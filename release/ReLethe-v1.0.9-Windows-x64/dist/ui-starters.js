'use strict';
// Original interactive examples. They are shown separately until explicitly saved.
const riverBlockStarters=[
 {
  title:'Heart burst',zh:'爱心点赞',entry:'HeartBurst.tsx',url:'',files:[
   {name:'HeartBurst.tsx',text:`import { useState } from "react";
import { Heart } from "lucide-react";
import { motion } from "framer-motion";
import "./HeartBurst.css";

export function HeartBurst({ count = 128 }: { count?: number }) {
  const [liked, setLiked] = useState(false);
  return (
    <motion.button className="heart-burst" aria-pressed={liked}
      aria-label="Like" onClick={() => setLiked(!liked)}
      whileTap={{ scale: 0.92 }}>
      <motion.span key={String(liked)}
        animate={{ scale: liked ? [1, 1.5, 0.96, 1] : 1, rotate: liked ? [0,-14,5,0] : 0 }}>
        <Heart size={25} fill={liked ? "currentColor" : "none"} strokeWidth={2.3} />
        {liked && Array.from({length: 8}, (_, i) => (
          <i key={i} style={{ transform: "rotate(" + i * 45 + "deg)" }} />
        ))}
      </motion.span>
      <span>{count + Number(liked)}</span>
    </motion.button>
  );
}
`},
   {name:'HeartBurst.css',text:`.heart-burst {
  display: flex; align-items: center; gap: 12px; border-radius: 99px;
  padding: 17px 26px; background: linear-gradient(white, #fffafa);
  box-shadow: 0 12px 22px #9833431c, 0 3px 4px #9a27421c, inset 0 -2px 3px #b31d3712;
  border: 1px solid #fff; cursor: pointer; color: #292831;
  font: 700 21px/1.2 system-ui, sans-serif; font-variant-numeric: tabular-nums;
}
.heart-burst span:first-child { display: flex; color: #f34f72; position: relative; }
.heart-burst i { position: absolute; inset: 0; pointer-events: none; }
.heart-burst i::before {
  content: ""; position: absolute; left: 44%; top: 0; width: 4px; height: 6px;
  background: currentColor; border-radius: 5px; animation: burst .42s ease-out both;
}
@keyframes burst { to { opacity: 0; transform: translateY(-17px) scale(.4); } }
`}]
 },
 {
  title:'Focus timer',zh:'专注计时器',entry:'FocusTimer.jsx',url:'',files:[
   {name:'FocusTimer.jsx',text:`import { useEffect, useState } from "react";
import { Play, Pause, TimerReset } from "lucide-react";
import "./FocusTimer.css";

export default function FocusTimer() {
  const [left, setLeft] = useState(1500);
  const [end, setEnd] = useState(0);
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) setEnd(0);
    }, 250);
    return () => clearInterval(id);
  }, [end]);
  const two = n => String(n).padStart(2, "0");
  return (
    <div className="focus-timer">
      <button aria-label="Reset" onClick={() => { setLeft(1500); setEnd(0); }}>
        <TimerReset size={20} />
      </button>
      {two(Math.floor(left / 60))}:{two(left % 60)}
      <button aria-label={end ? "Pause" : "Start"}
        onClick={() => setEnd(end ? 0 : Date.now() + (left || 1500) * 1000)}>
        {end ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>
    </div>
  );
}
`},
   {name:'FocusTimer.css',text:`.focus-timer {
  display: flex; align-items: center; gap: 12px; padding: 12px;
  color: #102e30; background: #fff; border-radius: 22px;
  box-shadow: 0 14px 24px #17483f1c, 0 2px 4px #17483f1a, inset 0 -2px 2px #17483f0e;
  font: 650 23px/1 system-ui, sans-serif; font-variant-numeric: tabular-nums;
}
.focus-timer button {
  width: 34px; height: 34px; display: grid; place-items: center; cursor: pointer;
  border: 0; border-radius: 50%; color: #148876; background: #e1f8ef;
}
.focus-timer button:last-child { background: #153d39; color: white; }
.focus-timer button:active { transform: scale(.92); }
`}]
 },
 {
  title:'Day & night',zh:'昼夜切换',entry:'index.html',url:'',files:[
   {name:'index.html',text:`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Day &amp; night</title>
  <link rel="stylesheet" href="./sky.css">
</head>
<body>
  <label class="sky">
    <input type="checkbox" aria-label="Night mode">
    <span class="scene"><i></i><b></b><em></em></span>
  </label>
</body>
</html>
`},
   {name:'sky.css',text:`.sky {
  display: block; position: relative; width: 132px; height: 66px;
  border-radius: 36px; cursor: pointer; box-shadow: 0 10px 19px #3a4b9129, 0 2px 4px #243a6d24;
}
.sky input { position: absolute; inset: 0; opacity: 0; cursor: pointer; margin: 0; }
.sky:focus-within { outline: 2px solid #5372ee; outline-offset: 4px; }
.sky .scene {
  position: absolute; inset: 0; background: #74bcfa;
  border: 4px solid #ffffffec; overflow: hidden; border-radius: inherit; transition: .45s;
}
.sky i,.sky b,.sky em { position: absolute; display: block; transition: .5s; border-radius: 50%; }
.sky i {
  width: 44px; height: 44px; left: 7px; top: 7px; background: #ffe782;
  box-shadow: inset -2px -3px 4px #ffca52, 0 0 0 10px #ffffff29, 0 0 0 20px #ffffff19;
}
.sky b {
  background: #fff; width: 34px; height: 34px; right: -6px; bottom: 5px;
  box-shadow: -16px 13px #fff, -37px 20px #fff, -53px 26px #fff, -6px 24px #fff, -4px -10px #d4edff, -26px 3px #d4edff;
}
.sky em { left: 24px; top: 14px; width: 3px; height: 3px; opacity: 0; background: white;
  box-shadow: 13px 23px white, 36px 10px white, -7px 16px white, 21px -4px white; }
.sky input:checked + .scene { background: #273057; border-color: #60698c; }
.sky input:checked + .scene i { transform: translateX(66px); background: #eff3ff;
  box-shadow: inset -3px -4px 2px #cfdbf4, 0 0 0 8px #ffffff0e, 0 0 0 16px #ffffff0a; }
.sky input:checked + .scene b { transform: translateY(55px); }
.sky input:checked + .scene em { opacity: 1; transform: rotate(12deg); }
`}]
 }
];
