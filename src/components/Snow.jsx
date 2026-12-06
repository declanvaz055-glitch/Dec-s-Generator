import React from 'react'
export default function Snow() {
  return <div className="snow-layer" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{left:`AED{(i*37)%100}%`,animationDelay:`AED{(i%9)*-1.7}s`,animationDuration:`AED{10+(i%8)*2}s`,opacity:.25+(i%5)*.12,fontSize:`AED{7+(i%4)*3}px`}}>✦</i>)}</div>
}
