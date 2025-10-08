const functions = require('firebase-functions');
const admin = require('firebase-admin');
const geofire = require('geofire-common');
admin.initializeApp();
const db = admin.firestore();

// Auto-expire drops (runs every 5 minutes)
exports.expireOldDrops = functions.pubsub.schedule('every 5 minutes').onRun(async (context) => {
  const now = admin.firestore.Timestamp.now();
  const snaps = await db.collection('drops').where('status', '==', 'active').where('expiresAt', '<=', now).get();
  if (snaps.empty) return null;
  const batch = db.batch();
  snaps.forEach(doc => batch.update(doc.ref, { status: 'expired' }));
  await batch.commit();
  console.log('Expired drops:', snaps.size);
  return null;
});

// Notify nearby users when a new drop is created
exports.notifyNearbyUsers = functions.firestore.document('drops/{dropId}').onCreate(async (snap, context) => {
  const drop = snap.data();
  if (!drop || !drop.location) return null;
  const radiusMeters = 300;
  const usersSnap = await db.collection('users').get();
  const tokens = [];
  usersSnap.forEach(u => {
    const user = u.data();
    if (!user || !user.location || !user.fcmToken) return;
    const distanceKm = geofire.distanceBetween([drop.location.latitude, drop.location.longitude], [user.location.lat, user.location.long]);
    if (distanceKm * 1000 <= radiusMeters && u.id !== drop.donorUid) tokens.push(user.fcmToken);
  });
  if (tokens.length === 0) return null;
  const message = {
    notification: { title: '🍱 New MealDrop nearby!', body: drop.title || 'A fresh drop is available nearby' }
  };
  try {
    const resp = await admin.messaging().sendMulticast({ tokens, ...message });
    console.log('Notifications sent:', resp.successCount);
  } catch (err) {
    console.error('FCM error', err);
  }
  return null;
});

// On claim created - mark drop as claimed and create chat document
exports.onClaimCreated = functions.firestore.document('claims/{claimId}').onCreate(async (snap, context) => {
  const claim = snap.data();
  if (!claim || !claim.dropId) return null;
  const dropRef = db.collection('drops').doc(claim.dropId);
  await dropRef.update({ status: 'claimed' });
  await db.collection('chats').doc(claim.dropId).set({
    dropId: claim.dropId,
    donorUid: claim.donorUid || null,
    claimerUid: claim.claimerUid,
    createdAt: admin.firestore.Timestamp.now()
  }, { merge: true });
  return null;
});

// Update reputation on rating
exports.onRatingCreated = functions.firestore.document('ratings/{ratingId}').onCreate(async (snap, context) => {
  const r = snap.data();
  if (!r || !r.toUid || typeof r.value !== 'number') return null;
  const userRef = db.collection('users').doc(r.toUid);
  await userRef.update({ reputation: admin.firestore.FieldValue.increment(r.value) });
  return null;
});

// Optional: notify chat participant on new message (subcollection trigger)
exports.onMessageCreated = functions.firestore.document('chats/{chatId}/messages/{messageId}').onCreate(async (snap, context) => {
  const msg = snap.data();
  if (!msg) return null;
  const chatId = context.params.chatId;
  const chatDoc = await db.collection('chats').doc(chatId).get();
  if (!chatDoc.exists) return null;
  const chat = chatDoc.data();
  const otherUid = (msg.senderUid === chat.donorUid) ? chat.claimerUid : chat.donorUid;
  const userDoc = await db.collection('users').doc(otherUid).get();
  if (!userDoc.exists) return null;
  const user = userDoc.data();
  if (!user.fcmToken) return null;
  const payload = { notification: { title: 'New MealDrop message', body: msg.text || 'You have a new message' } };
  try {
    await admin.messaging().sendToDevice(user.fcmToken, payload);
  } catch (e) {
    console.error('Error sending chat notification', e);
  }
  return null;
});
