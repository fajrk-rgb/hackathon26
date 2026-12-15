import { memo, useId } from "react";

// The same little clinic appears at different scales throughout the workspace.
function Cypress({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${h / 100})`}>
      <path d="M-1 1V-19H1V1Z" fill="#173e35" />
      <path
        d="M0-100C-4-94-12-54-11-32Q-12-8 0-9Q13-10 10-38T0-100"
        fill="#175346"
      />
      <path d="M0-100Q11-56 11-30Q11-9 0-9Z" fill="#0b4037" />
      <path
        d="M-3-28L-6-33M-3-45L-6-50M-3-64L-5-67"
        stroke="#55866b"
        strokeWidth="1.4"
      />
    </g>
  );
}
function Sprig({
  x,
  y,
  angle,
  scale,
  color,
}: {
  x: number;
  y: number;
  angle: number;
  scale: number;
  color: string;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
      fill={color}
    >
      <path d="M0 0Q-20-85 0-158" stroke={color} strokeWidth="3" fill="none" />
      {Array.from({ length: 6 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${-10 + i * i * 0.22} ${-22 - i * 23}) scale(${1.18 - i * 0.105})`}
        >
          <path d="M0 0 Q-35-3-39-41 Q-7-34 0 0 M0-7Q4-41 37-46Q31-15 0-7" />
        </g>
      ))}
      <path d="M-1-147Q-14-185 12-203Q22-173-1-147" />
    </g>
  );
}
export function Frond() {
  return (
    <svg viewBox="0 0 230 225" className="frond" aria-hidden="true">
      <Sprig x={15} y={244} scale={1.12} angle={24} color="#a2bda0" />
      <Sprig x={30} y={240} scale={1} angle={54} color="#689577" />
      <Sprig x={15} y={233} scale={0.65} angle={-12} color="#316c57" />
    </svg>
  );
}
function Clinic() {
  return (
    <g transform="translate(394 204)">
      <path d="M0 98V38H200V98" fill="#f6e8c4" />
      <path d="M-15 39L21 0H179L212 39Z" fill="#246555" />
      <path d="M-12 39H212L210 44H-10Z" fill="#153f35" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M${22 + i * 11} 2l${(i - 7) * 4} 35`}
          stroke="#428068"
          strokeWidth="1.1"
        />
      ))}
      <path d="M0 44H201V52H0Z" fill="#dbc9a2" />
      {[10, 38, 132, 161].map((x) => (
        <g key={x} transform={`translate(${x} 58)`}>
          <rect width="20" height="27" fill="#326655" />
          <path d="M0 10H20M10 0V27" stroke="#f7eac9" strokeWidth="2" />
          <path d="M-2 29H22" stroke="#b09163" strokeWidth="2" />
        </g>
      ))}
      <path d="M62 98V21L95-13L128 21V98" fill="#fffae7" />
      <path
        d="M52 30L95-15L136 30"
        stroke="#113f37"
        fill="none"
        strokeWidth="7"
      />
      <path d="M95 12V37M83 24H107" stroke="#08795f" strokeWidth="8" />
      <path d="M77 98V68a18 18 0 0 1 36 0V98" fill="#235446" />
      <path d="M95 52V98M77 69H113" stroke="#95b091" strokeWidth="2" />
      <path d="M69 98H121M64 102H126" stroke="#faefce" strokeWidth="4" />
    </g>
  );
}
export const Hills = memo(function Hills() {
  const id = useId();
  return (
    <svg
      className="hills"
      viewBox="0 0 760 520"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + "mist"} x2="0" y2="1">
          <stop stopColor="#86ae90" />
          <stop offset="1" stopColor="#ecdfaf" />
        </linearGradient>
        <linearGradient id={id + "grass"} x2=".3" y2="1">
          <stop stopColor="#8fb374" />
          <stop offset="1" stopColor="#23664d" />
        </linearGradient>
        <linearGradient id={id + "sun"} x2="0" y2="1">
          <stop stopColor="#f3bd6d" />
          <stop offset="1" stopColor="#f6db95" />
        </linearGradient>
        <g id={id + "bird"}>
          <path d="M-16-4Q-6-5 0 2Q4-7 16-9Q3-2 0 7Q-5 0-16-4" fill="#265747" />
        </g>
        <g id={id + "bloom"}>
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse
              key={a}
              transform={`rotate(${a})`}
              cy="-5"
              rx="2.7"
              ry="5.6"
              fill="#fff2c8"
            />
          ))}
          <circle r="3.6" fill="#edaf48" />
        </g>
      </defs>
      <g className="sun">
        <circle cx="574" cy="111" r="90" fill="#f8d897" opacity=".16" />
        <circle cx="574" cy="111" r="69" fill={`url(#${id}sun)`} />
      </g>
      <g className="clouds" fill="#fff9e8" opacity=".86">
        <path d="M364 124Q403 122 412 112Q430 84 457 103Q493 63 530 101Q544 112 571 113L657 124Z" />
        <path d="M-45 113Q34 110 54 92Q71 76 94 91Q117 93 126 101Q192 111 247 113Z" />
      </g>
      <g className="flock">
        {[
          [269, 89, 0.7],
          [315, 55, 1.1],
          [349, 85, 0.55],
          [387, 41, 0.52],
          [236, 65, 0.4],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href={"#" + id + "bird"}
            transform={`translate(${x} ${y}) scale(${s})`}
          />
        ))}
      </g>
      <path
        fill="#bbcb9f"
        d="M0 167L80 139L134 161L168 157L260 181L329 145L370 137L405 130L465 155L509 151L599 127L647 125L734 87L760 80V365H0Z"
      />
      <path
        fill={`url(#${id}mist)`}
        d="M0 104Q54 115 101 140L198 157L251 173L311 204L358 205L413 180L508 172L579 140L669 124L734 96L760 100V390H0Z"
      />
      <path
        d="M760 124Q658 120 609 170L561 179Q523 175 475 198T360 226L270 268L760 332Z"
        fill="#65967c"
      />
      <path
        d="M0 139Q43 143 118 182T213 202Q286 204 397 276L0 326Z"
        fill="#609678"
      />
      <path
        d="M0 167Q97 204 155 211T273 252Q299 265 377 271L0 379Z"
        fill="#407e68"
      />
      <path
        d="M760 159Q681 174 626 213T500 241L164 333L760 420Z"
        fill="#37765b"
      />
      {Array.from({ length: 92 }, (_, i) => {
        const x = i * 8.5,
          y = x < 340 ? 184 + x * 0.28 : 290 - (x - 340) * 0.26;
        const h = 11 + Math.sin(i * 84) * 8;
        return (
          <path
            key={i}
            d={`M${x} ${y + 15}l6 -${h + 15}l8 ${h + 15}Z`}
            fill={x < 340 ? "#407e68" : "#37765b"}
          />
        );
      })}
      <path d="M0 252Q158 218 301 284T760 294V520H0Z" fill="#90ad66" />
      <path d="M0 280Q130 259 243 295T410 324L0 426Z" fill="#578c59" />
      <path
        d="M0 364C250 379 473 208 760 291V520H0Z"
        fill={`url(#${id}grass)`}
      />
      <path
        d="M182 358Q304 289 433 282Q567 250 760 311Q489 253 182 358"
        fill="#c1c98a"
      />
      {[
        [318, 309, 97],
        [344, 304, 140],
        [374, 296, 80],
        [626, 304, 145],
        [655, 298, 101],
        [680, 315, 182],
        [712, 325, 125],
        [733, 312, 204],
        [97, 303, 87],
        [118, 304, 62],
      ].map(([x, y, h]) => (
        <Cypress key={x} x={x} y={y} h={h} />
      ))}
      <Clinic />
      <path
        d="M0 383Q206 362 352 309Q439 272 760 318V520H0Z"
        fill={`url(#${id}grass)`}
      />
      <path
        fill="#eddb9d"
        d="M488 302L497 302C381 361 727 356 516 419Q379 453 366 520H183Q215 439 453 400C695 364 342 354 488 302"
      />
      <path
        fill="#fff2ca"
        d="M489 302Q417 343 555 364Q449 342 489 302M249 520Q257 454 443 411Q308 449 278 520"
        opacity=".7"
      />
      <g fill="#316c4d">
        {[383, 397, 409, 420, 574, 590, 608, 620, 637, 643, 660].map((x, i) => (
          <circle key={x} cx={x} cy={304 + (i % 4)} r={8 + (i % 3) * 4} />
        ))}
      </g>
      <path d="M0 292Q116 272 316 372Q148 352 0 440Z" fill="#276b4f" />
      <path d="M760 283Q651 291 578 367L760 345" fill="#236147" />
      {Array.from({ length: 98 }, (_, i) => {
        const x = 380 + 363 * Math.sin(i * 48.53),
          y = 338 + i * 1.86;
        if ((x > 420 && x < 573 && y < 420) || (y > 383 && x > 150 && x < 534))
          return null;
        return (
          <path
            key={i}
            d={`M${x} ${y}l10 -3m-8 2l5 -6`}
            stroke="#d8db95"
            strokeWidth="1.6"
            opacity=".62"
          />
        );
      })}
      <path d="M0 332Q152 315 325 442Q529 481 760 313V520H0Z" fill="#195a45" />
      <path d="M0 407Q184 332 398 486Q611 371 760 396V520H0Z" fill="#104739" />
      <g className="branches">
        {[
          [15, 421, 22, 1.24],
          [70, 424, 56, 0.94],
          [41, 437, -12, 1.5],
          [763, 435, -40, 1.31],
          [708, 422, -12, 1.17],
          [671, 450, -65, 1.01],
        ].map(([x, y, angle, scale], i) => (
          <Sprig
            key={x}
            {...{ x, y, angle, scale }}
            color={
              [
                "#477e4e",
                "#80a959",
                "#184f40",
                "#629549",
                "#164d3a",
                "#36734b",
              ][i]
            }
          />
        ))}
      </g>
      <g>
        {Array.from({ length: 22 }, (_, i) => {
          const x = i < 11 ? 6 + i * 18 : 553 + (i - 11) * 20,
            y = 385 + 36 * Math.sin(i * 26.4),
            s = 0.45 + (i % 5) * 0.16;
          return (
            <g key={x}>
              <path
                d={`M${x} ${y}q-8 32 12 73`}
                stroke="#a1bb6b"
                strokeWidth="2"
                fill="none"
              />
              <use
                href={"#" + id + "bloom"}
                transform={`translate(${x} ${y}) scale(${s}) rotate(${i * 25})`}
              />
            </g>
          );
        })}
      </g>
      <path
        d="M0 440Q130 416 237 466T458 464Q660 418 760 436V520H0Z"
        fill="#103f33"
      />
    </svg>
  );
});
