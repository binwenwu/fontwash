import type { CSSProperties } from "react";
export function Shell() {
  return (
    <>
      <svg className="p handle" viewBox="0 0 465 100" aria-hidden="true">
        <defs>
          <linearGradient id="metal" x2="0" y2="1">
            <stop stopColor="#13132c" />
            <stop offset=".07" stopColor="#fff" />
            <stop offset=".14" stopColor="#616379" />
            <stop offset=".25" stopColor="#fff9f1" />
            <stop offset=".39" stopColor="#4b3840" />
            <stop offset=".55" stopColor="#f2c79e" />
            <stop offset=".64" stopColor="#776061" />
            <stop offset=".8" stopColor="#382433" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id="grip" x2="0" y2="1">
            <stop stopColor="#fffcf4" />
            <stop offset=".15" stopColor="#fbe5cf" />
            <stop offset=".2" stopColor="#fffaf1" />
            <stop offset=".34" stopColor="#fae5cc" />
            <stop offset=".63" stopColor="#e8c5a2" />
            <stop offset=".94" stopColor="#b7805b" />
            <stop offset="1" stopColor="#fad6a7" />
          </linearGradient>
          <linearGradient id="glint">
            <stop stopColor="#77574a" />
            <stop offset=".035" stopColor="#ffefdc" />
            <stop offset=".11" stopColor="#ffdeb300" />
            <stop offset=".94" stopColor="#fcc49b00" />
            <stop offset=".98" stopColor="#fffbe7" />
            <stop offset="1" stopColor="#af7e65" />
          </linearGradient>
          <path id="rail" d="M34 88Q36 27 93 27H372Q429 27 431 88" />
        </defs>
        <g fill="none">
          <use href="#rail" stroke="#ece1db" strokeWidth="33" />
          <use href="#rail" stroke="#372638" strokeWidth="30" />
          <use href="#rail" stroke="#a39195" strokeWidth="27" />
          <use href="#rail" stroke="#fff5e6" strokeWidth="24" />
          <use href="#rail" stroke="#706572" strokeWidth="21" />
          <use href="#rail" stroke="#382433" strokeWidth="15" />
          <use href="#rail" stroke="#ba937b" strokeWidth="9" />
          <use href="#rail" stroke="#57474b" strokeWidth="6" />
          <use href="#rail" stroke="#ffe7ce" strokeWidth="2" />
        </g>
        <g fill="url(#metal)" stroke="#f9d6b7">
          <rect x="3" y="83" width="62" height="16" rx="10" />
          <rect x="400" y="83" width="62" height="16" rx="10" />
        </g>
        <rect x="93" y="4" width="279" height="46" rx="10" fill="url(#grip)" stroke="#fff4db" />
        <rect x="93" y="4" width="279" height="46" rx="10" fill="url(#glint)" opacity=".55" />
      </svg>
      <div className="p ground"></div>
      <div className="p foot"></div>
      <div className="p foot right"></div>
      <div className="p case"></div>
      <div className="p enamel">
        <i className="screw desktop" style={{ "--l": "3%", "--t": "7%" } as CSSProperties}></i>
        <i
          className="screw desktop"
          style={{ "--l": "96.8%", "--t": "7%", "--a": "-24deg" } as CSSProperties}
        ></i>
        <i
          className="screw desktop"
          style={{ "--l": "3%", "--t": "93%", "--a": "24deg" } as CSSProperties}
        ></i>
        <i
          className="screw desktop"
          style={{ "--l": "97%", "--t": "93%", "--a": "-6deg" } as CSSProperties}
        ></i>
        <i
          className="screw mobile"
          style={{ "--l": "16%", "--t": "15.5%", "--d": "4.3%" } as CSSProperties}
        ></i>
        <i
          className="screw mobile"
          style={{ "--l": "82%", "--t": "15.5%", "--d": "4.3%", "--a": "-15deg" } as CSSProperties}
        ></i>
        <i
          className="screw mobile"
          style={{ "--l": "91%", "--t": "96%", "--d": "4.3%", "--a": "24deg" } as CSSProperties}
        ></i>
      </div>
    </>
  );
}
export function Brand() {
  return (
    <>
      <svg className="brand p" viewBox="0 0 424 67" role="img" aria-label="Font Compressor" fill="#fff">
        <g transform="skewX(-14) translate(9 0)">
          <path d="M8 22L53 15Q61 14 56 21L52 24H8Q5 23 8 22M-5 36L49 29Q58 29 52 36L49 38H-5Q-9 37-5 36M5 50L46 44Q54 44 49 51L45 53H4Q1 52 5 50" />
          <text
            x="66"
            y="53"
            fontFamily="Helvetica Neue,Arial Black,sans-serif"
            fontSize="47"
            fontWeight="900"
            textLength="350"
            lengthAdjust="spacingAndGlyphs"
            stroke="white"
            strokeWidth="1.7"
            strokeLinejoin="round"
          >
            Font Compressor
          </text>
        </g>
      </svg>
    </>
  );
}
export function Sock() {
  return (
    <>
      <svg viewBox="0 0 240 230" preserveAspectRatio="none">
        <defs>
          <linearGradient id="wool" x1=".16" y1=".35" x2=".7" y2=".62">
            <stop stopColor="#b88975" />
            <stop offset=".17" stopColor="#fffefb" />
            <stop offset=".42" stopColor="#fffcf0" />
            <stop offset=".76" stopColor="#e4c7ae" />
            <stop offset="1" stopColor="#fffefb" />
          </linearGradient>
          <linearGradient id="cuff" x2="0" y2="1">
            <stop stopColor="#fffdf8" />
            <stop offset=".31" stopColor="#fff5e9" />
            <stop offset=".67" stopColor="#efd7c9" />
            <stop offset="1" stopColor="#855743" />
          </linearGradient>
          <pattern id="knit" patternUnits="userSpaceOnUse" width="5" height="6" patternTransform="rotate(19)">
            <path
              d="M.5 0L2.5 4.8L4.5 0"
              stroke="#743728"
              strokeOpacity=".45"
              strokeWidth="1.25"
              fill="none"
            />
            <path d="M1 3L2.5 6L4 3" stroke="#fff" strokeOpacity=".8" strokeWidth="1.3" fill="none" />
          </pattern>
          <path
            id="stocking"
            d="M237 28Q185 16 171 45Q160 74 137 143Q130 166 114 169Q100 169 84 193Q54 237 22 218Q-6 201 19 165Q47 136 60 109Q72 81 85 42Q94 1 129 6L209 18Q227 20 237 28Z"
          />
          <clipPath id="sockEdge">
            <use href="#stocking" />
          </clipPath>
        </defs>
        <path d="M124 6Q199 13 219 21L237 28L149 32" fill="url(#cuff)" />
        <use href="#stocking" fill="url(#wool)" stroke="#fffded" strokeWidth="1.4" />
        <g clipPath="url(#sockEdge)">
          <path d="M65 44L193 90M54 72L180 118" stroke="#1037ac" strokeWidth="16" />
          <path
            d="M143 117Q99 150 120 169M7 175Q35 187 61 227M80 38L170 70"
            stroke="#aa765c"
            opacity=".35"
            strokeWidth="2"
            fill="none"
          />
          <use href="#stocking" fill="url(#knit)" opacity=".85" />
          <path
            d="M83 39Q50 145 16 176Q-9 219 49 227M146 132Q129 160 114 156"
            fill="none"
            stroke="#713b2d"
            opacity=".17"
            strokeWidth="16"
          />
        </g>
      </svg>
    </>
  );
}
export function Bolts() {
  return (
    <>
      <i
        className="screw"
        style={{ "--l": "24.5%", "--t": "13.6%", "--d": "3.65%", "--a": "23deg" } as CSSProperties}
      ></i>
      <i
        className="screw"
        style={{ "--l": "80.5%", "--t": "13.6%", "--d": "3.65%", "--a": "-12deg" } as CSSProperties}
      ></i>
      <i className="screw" style={{ "--l": "17.8%", "--t": "81%", "--d": "3.65%" } as CSSProperties}></i>
      <i
        className="screw"
        style={{ "--l": "80.5%", "--t": "83%", "--d": "3.65%", "--a": "-26deg" } as CSSProperties}
      ></i>
    </>
  );
}
export function Eject() {
  return (
    <>
      <svg viewBox="0 0 32 32" fill="currentColor">
        <path d="M2 16L14 3Q16 1 18 3L30 16Q32 19 28 19H4Q0 19 2 16M2 24Q2 23 4 23H28Q30 23 30 25V29H2Z" />
      </svg>
    </>
  );
}
export function Speaker() {
  return (
    <>
      <svg viewBox="0 0 42 40" stroke="currentColor" fill="none" strokeWidth="3.4" strokeLinecap="round">
        <path fill="currentColor" strokeLinejoin="round" d="M3 16H9L17 9V31L9 24H3Z" />
        <path className="waves" d="M24 14Q30 20 24 26M30 7Q44 20 30 33" />
        <path className="quiet" d="M25 14L37 26M25 26L37 14" />
      </svg>
    </>
  );
}
