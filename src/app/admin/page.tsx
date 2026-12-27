"use client";
import { useState } from "react";
import Link from "next/link";
import { API_URL, authHeaders } from "@/lib/api";

export default function AdminPage(){
  const [runs,setRuns]=useState("4"); const [status,setStatus]=useState("");
  async function simulate(){
    setStatus("Submitting...");
    const response=await fetch(`${API_URL}/api/matches/demo/simulate`,{method:"POST",headers:{...authHeaders(),"Content-Type":"application/json"},body:JSON.stringify({battingRuns:Number(runs)})});
    const data=await response.json();setStatus(response.ok?`Delivery ${data.ball.seq} submitted`:(data.error||"Admin access required"));
  }
  return <main className="shell"><nav className="nav"><Link className="brand" href="/">Krikbuzz <span>Live</span></Link><Link className="btn" href="/match/demo">Match centre</Link></nav><section className="dashboard"><h1>Admin control</h1><div className="card" style={{maxWidth:520}}><h2>Demo delivery</h2><label className="field">Batting runs<select value={runs} onChange={e=>setRuns(e.target.value)} style={{padding:12}}><option>0</option><option>1</option><option>2</option><option>3</option><option>4</option><option>6</option></select></label><button className="btn btn-primary" onClick={simulate}>Submit delivery</button><p className="muted">{status}</p></div></section></main>;
}
