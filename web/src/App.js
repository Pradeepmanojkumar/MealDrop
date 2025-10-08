import React, { useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, query, where, orderBy, serverTimestamp } from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function App(){
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [drops, setDrops] = useState([]);

  useEffect(()=>{
    // simple auth listener
    const unsub = auth.onAuthStateChanged(u=> setUser(u));
    return ()=> unsub();
  },[]);

  useEffect(()=>{
    const q = query(collection(db,'drops'), where('status','==','active'), orderBy('createdAt','desc'));
    const unsub = onSnapshot(q, snap=>{
      const arr = [];
      snap.forEach(d=> arr.push({ id: d.id, ...d.data() }));
      setDrops(arr);
    });
    return ()=> unsub();
  },[]);

  async function signup(){
    await createUserWithEmailAndPassword(auth, email, password);
  }
  async function login(){
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function createDrop(){
    if(!user) return alert('Login first');
    const title = prompt('Title');
    const desc = prompt('Description');
    const lat = parseFloat(prompt('Latitude', '10.96')) || 10.96;
    const long = parseFloat(prompt('Longitude', '76.99')) || 76.99;
    const now = serverTimestamp();
    await addDoc(collection(db,'drops'), {
      donorUid: user.uid,
      title,
      description: desc,
      status: 'active',
      location: { latitude: lat, longitude: long },
      createdAt: now,
      expiresAt: new Date(Date.now()+60*60*1000)
    });
  }

  async function claimDrop(dropId){
    if(!user) return alert('Login first');
    await addDoc(collection(db,'claims'), {
      dropId,
      claimerUid: user.uid,
      claimedAt: serverTimestamp()
    });
    alert('Claim requested');
  }

  return (<div style={{padding:20}}>
    <h1>MealDrop Demo</h1>
    {!user ? (<div>
      <input placeholder='email' value={email} onChange={e=>setEmail(e.target.value)}/>
      <input placeholder='password' type='password' value={password} onChange={e=>setPassword(e.target.value)}/>
      <button onClick={signup}>Sign up</button>
      <button onClick={login}>Login</button>
    </div>) : (<div>
      <div>Welcome {user.email}</div>
      <button onClick={()=>createDrop()}>Create Drop</button>
    </div>)}
    <h2>Active Drops</h2>
    <ul>
      {drops.map(d=> (<li key={d.id}><b>{d.title}</b> - {d.description} <button onClick={()=>claimDrop(d.id)}>Claim</button></li>))}
    </ul>
  </div>);
}
