"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { API_URL, authHeaders } from "@/lib/api";

type Ball = { seq:number; runs:number; wicket:boolean; overNumber:number; ballNumber:number; commentary?:string };
type Match = { id:string; teamA:string; teamB:string; score:number; wickets:number; overs:string; runRate:string; recentBalls:Ball[]; battingTeam:string; currentOver:number };
type LeaderboardRow = { rank:number; name:string; totalPoints:number; totalPredictions:number; correctPredictions:number; exactPredictions:number };
type ChatMessage = { id:string; userId:string; username:string; matchId:string; text:string; timestamp:string };

export default function MatchPage() {
  const [match,setMatch]=useState<Match|null>(null);
  const [balls,setBalls]=useState<Ball[]>([]);
  const [connected,setConnected]=useState(false);
  const [chat,setChat]=useState<ChatMessage[]>([]);
  const [chatText,setChatText]=useState("");
  const [chatLoading,setChatLoading]=useState(true);
  const [chatSending,setChatSending]=useState(false);
  const [chatError,setChatError]=useState("");
  const chatEndRef=useRef<HTMLDivElement|null>(null);
  const [bucket,setBucket]=useState("0-5");
  const [predictionMessage,setPredictionMessage]=useState("");
  const [predictionLoading,setPredictionLoading]=useState(false);
  const [submittedPrediction,setSubmittedPrediction]=useState<string|null>(null);
  const [leaderboard,setLeaderboard]=useState<LeaderboardRow[]>([]);
  const [leaderboardLoading,setLeaderboardLoading]=useState(true);
  const [leaderboardError,setLeaderboardError]=useState("");
  const [question,setQuestion]=useState("");
  const [answer,setAnswer]=useState("");
  const lastSeq=useRef(0);

  async function refresh(){
    const [m,l] = await Promise.all([
      fetch(`${API_URL}/api/matches/demo`).then(r=>r.json()),
      fetch(`${API_URL}/api/matches/demo/leaderboard`).then(r=>r.json()),
    ]);
    setMatch(m);
    setLeaderboardLoading(false);
    if (l.error) setLeaderboardError(l.error);
    else setLeaderboard(l.leaderboard||[]);
  }
  async function loadChat(){
    try {
      const response=await fetch(`${API_URL}/api/matches/demo/chat?limit=100`);
      if(!response.ok) throw new Error("Chat history could not be loaded");
      const data=await response.json();
      setChat(data.messages||[]);
      setChatError("");
    } catch(error) {
      setChatError(error instanceof Error?error.message:"Chat is temporarily unavailable");
    } finally {
      setChatLoading(false);
    }
  }
  useEffect(()=>{refresh();loadChat();const timer=setInterval(refresh,5000);return()=>clearInterval(timer)},[]);
  useEffect(()=>{chatEndRef.current?.scrollIntoView({behavior:"smooth",block:"end"})},[chat]);
  useEffect(()=>{
    let ws:WebSocket|undefined; let reconnect:number|undefined;
    const connect=()=>{
      const url=new URL(API_URL); url.protocol=url.protocol==="https:"?"wss":"ws"; url.pathname="/ws"; url.search=`?matchId=demo&since=${lastSeq.current}`;
      ws=new WebSocket(url.toString());
      ws.onopen=()=>{setConnected(true);loadChat()};
      ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.type==="ball"){
        const seq=Number(msg.seq); if(seq<=lastSeq.current)return; lastSeq.current=seq;
        setBalls(v=>[msg.data,...v].filter((b,i,a)=>a.findIndex(x=>x.seq===b.seq)===i));
        refresh();
      } else if(msg.type==="chat"){
        setChat(v=>[...v,msg.data].filter((m:ChatMessage,i,a)=>a.findIndex(x=>x.id===m.id)===i));
      }};
      ws.onclose=()=>{setConnected(false);reconnect=window.setTimeout(connect,1500)};
      ws.onerror=()=>ws?.close();
    };
    connect();return()=>{if(reconnect)clearTimeout(reconnect);ws?.close()};
  },[]);

  async function postChat(e:React.FormEvent){
    e.preventDefault();
    if(!chatText.trim()||chatSending)return;
    setChatSending(true);
    setChatError("");
    try {
      const r=await fetch(`${API_URL}/api/matches/demo/chat`,{method:"POST",headers:{...authHeaders(),"Content-Type":"application/json"},body:JSON.stringify({text:chatText})});
      const d=await r.json();
      if(r.ok){
        setChatText("");
        setChat(v=>[...v,d.message].filter((m:ChatMessage,i,a)=>a.findIndex(x=>x.id===m.id)===i));
      }else if(r.status===429){
        setChatError("You’ve sent 5 messages recently. Please wait a few seconds.");
      }else if(r.status===422){
        setChatError(d.error||"This message was blocked by chat moderation.");
      }else if(r.status===401){
        setChatError("Log in to send a chat message.");
      }else{
        setChatError(d.error||"Could not send message.");
      }
    }catch{
      setChatError("Chat is temporarily unavailable. Please try again.");
    }finally{
      setChatSending(false);
    }
  }
  async function predict(){
    if(!match) return;
    setPredictionLoading(true);
    setPredictionMessage("");
    const r=await fetch(`${API_URL}/api/matches/demo/predictions`,{method:"POST",headers:{...authHeaders(),"Content-Type":"application/json"},body:JSON.stringify({innings:1,over:match.currentOver,bucket})});const d=await r.json();
    setPredictionLoading(false);
    if(r.ok){
      setSubmittedPrediction(bucket);
      setPredictionMessage(`Submitted ${bucket} for over ${match.currentOver}`);
      refresh();
    }else setPredictionMessage(d.error||"Could not submit");
  }
  async function ask(e:React.FormEvent){
    e.preventDefault(); setAnswer("Thinking...");
    const r=await fetch(`${API_URL}/api/matches/demo/ask`,{method:"POST",headers:{...authHeaders(),"Content-Type":"application/json"},body:JSON.stringify({question})});const d=await r.json();setAnswer(d.answer||d.error||"No answer");
  }

  const feed=balls.length?balls:(match?.recentBalls||[]);
  return <main className="shell"><nav className="nav"><Link className="brand" href="/">Krikbuzz <span>Live</span></Link><div className="nav-links"><span className="muted">{connected?"● Live":"● Reconnecting"}</span><Link className="btn hide-mobile" href="/admin">Admin</Link></div></nav>
    <section className="dashboard"><div className="live-row"><span><b className="live">● LIVE</b> Demo Match</span><span>{connected?"Connected":"Offline"}</span></div>
      <div className="dash-grid" style={{marginTop:14}}>
        <div>
          <div className="card"><div className="teams"><div className="team"><div className="crest">IND</div><small>{match?.teamA||"India"}</small></div><div style={{textAlign:"center"}}><div className="score">{match?.score??"--"}/{match?.wickets??"--"}</div><div className="overs">{match?.overs||"0.0"} overs · RR {match?.runRate||"0.00"}</div></div><div className="team"><div className="crest">AUS</div><small>{match?.teamB||"Australia"}</small></div></div><div className="dash-score"><div className="metric">Batting team<strong>{match?.battingTeam||"India"}</strong></div><div className="metric">Delivery feed<strong>{feed.length}</strong></div></div></div>
          <div className="card" style={{marginTop:16}}><h2>Ball-by-ball</h2><div className="feed">{feed.length?feed.map(b=><div className="ball-row" key={b.seq}><div className="ball-badge">{b.wicket?"W":b.runs}</div><div><b>{b.overNumber}.{b.ballNumber}</b><p className="muted" style={{margin:"5px 0"}}>{b.commentary||`${b.runs} run${b.runs===1?"":"s"}${b.wicket?", wicket":""}`}</p></div></div>):<p className="muted">Waiting for the first delivery...</p>}</div></div>
        </div>
        <aside>
          <div className="card"><h2>Predict over {match?.currentOver||"--"}</h2>{submittedPrediction?<div className="submitted-state"><b>Prediction submitted</b><p>{submittedPrediction} for over {match?.currentOver}</p></div>:<><div className="buckets">{["0-5","6-10","11+"].map(v=><button key={v} className={`btn bucket ${bucket===v?"selected":""}`} onClick={()=>setBucket(v)}>{v}</button>)}</div><button className="btn btn-primary" disabled={predictionLoading||!match} style={{width:"100%",marginTop:10}} onClick={predict}>{predictionLoading?"Submitting...":"Submit prediction"}</button></>}{predictionMessage&&<p className="muted">{predictionMessage}</p>}</div>
          <div className="card" style={{marginTop:16}}><h2>Leaderboard</h2>{leaderboardLoading?<p className="muted">Loading leaderboard...</p>:leaderboardError?<p style={{color:"#ff7777"}}>{leaderboardError}</p>:leaderboard.length===0?<p className="muted">No predictions scored yet.</p>:<div className="leaderboard">{leaderboard.map(row=><div className="leader-row" key={row.rank}><b>{row.rank}</b><span>{row.name}<small>{row.correctPredictions} correct · {row.exactPredictions} exact · {row.totalPredictions} picks</small></span><strong>{row.totalPoints}</strong></div>)}</div>}</div>
          <div className="card" style={{marginTop:16}}><h2>Fan chat</h2><div className="chat" aria-live="polite" aria-label="Live fan chat">{chatLoading?<p className="muted">Loading chat...</p>:chat.length===0?<p className="muted">No messages yet. Start the conversation.</p>:chat.map(m=><div className="message" key={m.id}><b>{m.username}</b><small> · {new Date(m.timestamp).toLocaleTimeString()}</small><div>{m.text}</div></div>)}<div ref={chatEndRef}/></div>{chatError&&<p role="status" style={{color:"#ff9a9a"}}>{chatError}</p>}<form className="chat-form" onSubmit={postChat}><input aria-label="Chat message" value={chatText} onChange={e=>setChatText(e.target.value)} maxLength={500} placeholder="Message fans" required disabled={chatSending}/><button className="btn btn-primary" disabled={chatSending||!chatText.trim()}>{chatSending?"Sending...":"Send"}</button></form><small className="muted">Maximum 5 messages every 10 seconds.</small></div>
          <div className="card" style={{marginTop:16}}><h2>Ask the match</h2><form onSubmit={ask}><input className="field" style={{width:"100%",padding:10,borderRadius:8,border:"1px solid #ffffff1c",background:"#091525",color:"white"}} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What is the score?"/><button className="btn" style={{marginTop:8}}>Ask</button></form>{answer&&<p className="muted">{answer}</p>}</div>
        </aside>
      </div>
    </section>
  </main>;
}
