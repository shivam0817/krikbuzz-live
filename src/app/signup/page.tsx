"use client";
import { useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";

export default function SignupPage() {
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState("");
  async function signup(e:React.FormEvent){
    e.preventDefault(); setError("");
    const response=await fetch(`${API_URL}/api/auth/signup`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email,password})});
    const data=await response.json();
    if(!response.ok){setError(data.error||"Signup failed");return;}
    localStorage.setItem("krikbuzz_token",data.token); localStorage.setItem("krikbuzz_user",JSON.stringify(data.user)); location.href="/match/demo";
  }
  return <main className="auth"><form className="card auth-card" onSubmit={signup}><Link className="brand" href="/">Krikbuzz <span>Live</span></Link><h1>Join the match</h1>{error&&<p style={{color:"#ff7777"}}>{error}</p>}<label className="field">Name<input value={name} onChange={e=>setName(e.target.value)} required/></label><label className="field">Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label className="field">Password<input type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="btn btn-primary" style={{width:"100%"}}>Create account</button><p className="muted">Already registered? <Link href="/login">Log in</Link></p></form></main>;
}
