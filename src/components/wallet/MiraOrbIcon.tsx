'use client';

import React, { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/utils';

export type MiraMascotBehavior =
  | 'idle'
  | 'greeting'
  | 'wink'
  | 'look'
  | 'inspect'
  | 'note'
  | 'bill'
  | 'carried'
  | 'dropped';

export const MIRA_GREETING_DURATION_MS = 4200;
export const MIRA_DROP_DURATION_MS = 520;

export const MIRA_BEHAVIOR_CYCLE: ReadonlyArray<{
  behavior: Exclude<MiraMascotBehavior, 'greeting' | 'wink'>;
  durationMs: number;
}> = [
  { behavior: 'idle', durationMs: 2000 },
  { behavior: 'look', durationMs: 3600 },
  { behavior: 'idle', durationMs: 1600 },
  { behavior: 'inspect', durationMs: 5200 },
  { behavior: 'idle', durationMs: 1600 },
  { behavior: 'note', durationMs: 5200 },
  { behavior: 'idle', durationMs: 1600 },
  { behavior: 'bill', durationMs: 5400 },
];

const LOOK_ONLY_CYCLE: ReadonlyArray<{
  behavior: Exclude<MiraMascotBehavior, 'greeting' | 'wink'>;
  durationMs: number;
}> = [
  { behavior: 'idle', durationMs: 2600 },
  { behavior: 'look', durationMs: 3600 },
];

interface MiraOrbIconProps {
  size?: 'sm' | 'md' | 'lg';
  behavior?: MiraMascotBehavior | 'auto';
  autoMode?: 'full' | 'look-only';
  isActive?: boolean;
  className?: string;
}

/**
 * Định nghĩa hệ thống gradient & bộ lọc ánh sáng 3D Soft-Clay (không viền 2D, nổi khối mềm mượt như bản render 3D MoMo).
 */
function MoMo3DDefs({ uid }: { uid: string }) {
  return (
    <defs>
      {/* Sừng trắng 3D đổ bóng hình nón */}
      <linearGradient id={`${uid}-horn-3d`} x1="12%" y1="5%" x2="88%" y2="90%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="52%" stopColor="#F0EBF4" />
        <stop offset="88%" stopColor="#C8BDD1" />
        <stop offset="100%" stopColor="#B8ABC4" />
      </linearGradient>

      {/* Vỏ mũ hồng tươi phía sau tạo khối cầu 3D */}
      <radialGradient id={`${uid}-hood-back-3d`} cx="44%" cy="22%" r="72%">
        <stop offset="0%" stopColor="#FF8AD0" />
        <stop offset="32%" stopColor="#E93A9B" />
        <stop offset="72%" stopColor="#BD0F71" />
        <stop offset="100%" stopColor="#7D0048" />
      </radialGradient>

      {/* Viền mũ mận đậm 3D phía trước tách lớp có ánh sáng lồi */}
      <radialGradient id={`${uid}-hood-rim-3d`} cx="35%" cy="18%" r="78%">
        <stop offset="0%" stopColor="#D61A82" />
        <stop offset="46%" stopColor="#A50064" />
        <stop offset="82%" stopColor="#7A0047" />
        <stop offset="100%" stopColor="#580033" />
      </radialGradient>

      {/* Khuôn mặt da hồng đào 3D phồng mềm có bóng tối nhẹ ở viền trong mũ (ambient occlusion) */}
      <radialGradient id={`${uid}-skin-3d`} cx="48%" cy="36%" r="64%">
        <stop offset="0%" stopColor="#FFF7F9" />
        <stop offset="55%" stopColor="#FFE3EC" />
        <stop offset="84%" stopColor="#F7C2D5" />
        <stop offset="100%" stopColor="#DF94B0" />
      </radialGradient>

      {/* Má hồng 3D mềm lan tỏa */}
      <radialGradient id={`${uid}-blush-3d`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F472B6" stopOpacity="0.52" />
        <stop offset="60%" stopColor="#F472B6" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
      </radialGradient>

      {/* Bộ đồ phi hành gia trắng 3D clay (có highlight trái trên, bóng sâu phải dưới & rim-light nhẹ) */}
      <radialGradient id={`${uid}-suit-3d`} cx="32%" cy="22%" r="78%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="48%" stopColor="#F8F5FA" />
        <stop offset="80%" stopColor="#DDD5E5" />
        <stop offset="94%" stopColor="#C4B9CE" />
        <stop offset="100%" stopColor="#DBD3E3" />
      </radialGradient>

      {/* Cánh tay & chân trụ tròn 3D */}
      <linearGradient id={`${uid}-limb-3d`} x1="12%" y1="8%" x2="92%" y2="88%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="48%" stopColor="#F4EFF8" />
        <stop offset="82%" stopColor="#D1C7DB" />
        <stop offset="100%" stopColor="#C1B5CC" />
      </linearGradient>

      {/* Nút logo MoMo 3D nổi khối giữa ngực */}
      <linearGradient id={`${uid}-logo-3d`} x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#F0369B" />
        <stop offset="55%" stopColor="#C20E72" />
        <stop offset="100%" stopColor="#8A004F" />
      </linearGradient>

      {/* Bìa sổ hồng MoMo 3D */}
      <linearGradient id={`${uid}-book-3d`} x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor="#FF67B9" />
        <stop offset="48%" stopColor="#D82D8B" />
        <stop offset="100%" stopColor="#8E0052" />
      </linearGradient>

      {/* Tờ bill hóa đơn giấy 3D */}
      <linearGradient id={`${uid}-bill-3d`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="68%" stopColor="#FFF9FC" />
        <stop offset="100%" stopColor="#EADCE6" />
      </linearGradient>

      {/* Kính lúp 3D */}
      <linearGradient id={`${uid}-lens-rim-3d`} x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor="#64748B" />
        <stop offset="45%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <radialGradient id={`${uid}-lens-glass-3d`} cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.82" />
        <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#F9A8D4" stopOpacity="0.48" />
      </radialGradient>

      {/* Thân bút 3D */}
      <linearGradient id={`${uid}-pen-3d`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="45%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>

      {/* Lưỡi hồng 3D */}
      <radialGradient id={`${uid}-tongue-3d`} cx="40%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFA2D2" />
        <stop offset="60%" stopColor="#F43F96" />
        <stop offset="100%" stopColor="#BE185D" />
      </radialGradient>

      {/* Đổ bóng mềm cho khối 3D */}
      <filter id={`${uid}-soft-shadow`} x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#6E0040" floodOpacity="0.22" />
      </filter>
      <filter id={`${uid}-prop-shadow`} x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="4" stdDeviation="2.6" floodColor="#4A042E" floodOpacity="0.28" />
      </filter>
      <filter id={`${uid}-blur-glow`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.4" />
      </filter>
    </defs>
  );
}

/**
 * Đầu Mascot MoMo 3D Soft-Clay (tâm đầu tại (60, 48) trong viewBox 120×144).
 */
function MoMo3DHead({
  uid,
  activeBehavior,
  compact = false,
}: {
  uid: string;
  activeBehavior: MiraMascotBehavior;
  compact?: boolean;
}) {
  const isGreeting = activeBehavior === 'greeting';
  const isWink = activeBehavior === 'wink';
  const isInspect = activeBehavior === 'inspect';
  const isNote = activeBehavior === 'note';
  const isBill = activeBehavior === 'bill';
  const isLook = activeBehavior === 'look';
  const isCarried = activeBehavior === 'carried';
  const isDropped = activeBehavior === 'dropped';

  return (
    <g>
      {/* Nếp túm sau gáy khi bị nhấc xách lên như mèo con */}
      {isCarried && (
        <g className="mira3d-scruff-pinch">
          <path
            d="M49 16C52.5 5.5 56.2 -1 60 -1C63.8 -1 67.5 5.5 71 16Z"
            fill={`url(#${uid}-hood-back-3d)`}
          />
          <path
            d="M54.5 11.5C56.8 6.5 63.2 6.5 65.5 11.5"
            stroke="#7D0048"
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Vạch chuyển động nhấc bổng từ sau gáy */}
          <path d="M44 7L41 1M76 7L79 1" stroke="#D82D8B" strokeWidth="1.9" strokeLinecap="round" opacity="0.72" />
          <path d="M39 13L35 8M81 13L85 8" stroke="#F472B6" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        </g>
      )}

      {/* Hai sừng / ăng-ten 3D cong nhẹ sau đỉnh đầu, chóp hồng mận */}
      <g>
        {/* Sừng trái */}
        <path
          d="M27 32C25.5 21 29.8 11.2 35.6 7.4C38 5.8 40.4 7.8 40 11.8C39.6 17.2 40.4 22.8 42.2 27.6Z"
          fill={`url(#${uid}-horn-3d)`}
        />
        <path
          d="M30.9 13.6C32.8 10.2 34.7 8.1 35.8 7.3C38 5.8 40.4 7.6 40 11.7C39.9 13.4 39.9 14.8 40 16.2C37 14.5 33.9 13.8 30.9 13.6Z"
          fill={`url(#${uid}-hood-rim-3d)`}
        />
        <path
          d="M32.4 17.5C31.2 21 30.5 24.8 30.2 27.8"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.82"
        />

        {/* Sừng phải */}
        <path
          d="M93 32C94.5 21 90.2 11.2 84.4 7.4C82 5.8 79.6 7.8 80 11.8C80.4 17.2 79.6 22.8 77.8 27.6Z"
          fill={`url(#${uid}-horn-3d)`}
        />
        <path
          d="M89.1 13.6C87.2 10.2 85.3 8.1 84.2 7.3C82 5.8 79.6 7.6 80 11.7C80.1 13.4 80.1 14.8 80 16.2C83 14.5 86.1 13.8 89.1 13.6Z"
          fill={`url(#${uid}-hood-rim-3d)`}
        />
        <path
          d="M85.2 17.5C86.2 21 86.8 24.8 87.2 27.8"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>

      {/* Vỏ mũ sau 3D sáng bóng */}
      <ellipse cx="60" cy="47.5" rx="43.5" ry="38.5" fill={`url(#${uid}-hood-back-3d)`} />
      {/* Ánh sáng đỉnh đầu 3D mềm */}
      <ellipse
        cx="58"
        cy="19"
        rx="20"
        ry="7.5"
        fill="#FFB4DF"
        opacity="0.55"
        filter={`url(#${uid}-blur-glow)`}
      />

      {/* Viền mũ mận đậm 3D phía trước uốn tim giữa trán */}
      <path
        d="M60 22C67.8 22 75 17 83.4 18.8C96.2 21.6 103.6 34.4 103.6 50.4C103.6 71.8 88 87.5 60 87.5C32 87.5 16.4 71.8 16.4 50.4C16.4 34.4 23.8 21.6 36.6 18.8C45 17 52.2 22 60 22Z"
        fill={`url(#${uid}-hood-rim-3d)`}
      />

      {/* Highlight bóng 3D mềm uốn dọc rìa mũ */}
      <path
        d="M62 24.6C71.5 24.6 79.4 20.8 86.6 23.4C95.6 26.8 100.2 37.2 99.8 51.8"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.62"
        filter={`url(#${uid}-blur-glow)`}
      />
      <path
        d="M27.8 27.4C22.6 32.4 20 39.4 19.8 48.2"
        stroke="#FF9ED6"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.38"
        filter={`url(#${uid}-blur-glow)`}
      />

      {/* Khuôn mặt da hồng đào 3D nổi phồng mềm mịn */}
      <path
        d="M60 31.4C67.4 31.4 74.4 26.8 81.8 28.6C90.2 30.6 94.4 39.4 94.4 51.2C94.4 67.6 83.2 80.2 60 80.2C36.8 80.2 25.6 67.6 25.6 51.2C25.6 39.4 29.8 30.6 38.2 28.6C45.6 26.8 52.6 31.4 60 31.4Z"
        fill={`url(#${uid}-skin-3d)`}
      />
      {/* Ánh sáng trán 3D dịu nhẹ */}
      <ellipse
        cx="58"
        cy="37"
        rx="16"
        ry="5.5"
        fill="#FFFFFF"
        opacity="0.45"
        filter={`url(#${uid}-blur-glow)`}
      />

      {/* Gò má ửng hồng 3D */}
      <ellipse cx="36.8" cy="62.5" rx="8.8" ry="5.4" fill={`url(#${uid}-blush-3d)`} opacity={isCarried ? 0.92 : 1} />
      <ellipse cx="83.2" cy="62.5" rx="8.8" ry="5.4" fill={`url(#${uid}-blush-3d)`} opacity={isCarried ? 0.92 : 1} />

      {/* Nhóm mắt + lông mày chuyển động theo hành vi */}
      <g
        className={cn(
          !compact && isLook && 'mira-eye-look-around',
          !compact && isInspect && 'mira-inspect-eye-scan',
          !compact && isNote && 'mira-note-eye-watch',
          !compact && isBill && 'mira-bill-eye-read'
        )}
      >
        {/* Lông mày thẳng nở về hai đầu ngoài */}
        {isCarried ? (
          <>
            {/* Mày hơi nhướn ngơ ngác đáng yêu khi bị xách gáy */}
            <path d="M34 38.6L47.8 34.4L48.4 37.2L35 41.2Z" fill="#2A1320" />
            <path d="M86 38.6L72.2 34.4L71.6 37.2L85 41.2Z" fill="#2A1320" />
          </>
        ) : isInspect ? (
          <>
            <path d="M34.6 36.2L49 39.4L48.4 36.4L35.4 33.4Z" fill="#2A1320" />
            <path d="M85.4 36.2L71 39.4L71.6 36.4L84.6 33.4Z" fill="#2A1320" />
          </>
        ) : (
          <>
            <path
              d={
                isWink
                  ? 'M34.2 36.4L48.2 35.6L47.9 38.2L33.8 39.8Z'
                  : 'M35 37.8L48.5 39.8L48 37L36 34.4Z'
              }
              fill="#2A1320"
            />
            <path
              d={
                isWink
                  ? 'M85.6 35.2L71.6 38.6L72.3 41L86 38.4Z'
                  : 'M85 37.8L71.5 39.8L72 37L84 34.4Z'
              }
              fill="#2A1320"
            />
          </>
        )}

        {/* Đôi mắt biểu cảm 3D */}
        {isGreeting || isDropped ? (
          <>
            <path
              d="M32 54.4C36.6 46.2 48.4 46.2 52.4 53.6"
              stroke="#1E0E18"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M30.5 52.4L34 53.8"
              stroke="#1E0E18"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M67.6 53.6C71.6 46.2 83.4 46.2 88 54.4"
              stroke="#1E0E18"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M89.5 52.4L86 53.8"
              stroke="#1E0E18"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : (
          <g
            className={cn(!compact && !isWink && !isCarried && 'mira-eye-blink')}
            style={{ transformOrigin: '60px 52px' }}
          >
            {/* Mắt trái to tròn 3D */}
            <ellipse cx="44.2" cy="52.6" rx="10.8" ry="11.2" fill="#FFFFFF" />
            <ellipse cx="44.2" cy="45.2" rx="9.2" ry="3.2" fill="#D5C8D8" opacity="0.4" />
            <circle cx={isCarried ? 45.2 : 45.4} cy={isCarried ? 51.2 : 53.1} r="7.4" fill="#1B0A14" />
            <circle cx={isCarried ? 45.2 : 45.4} cy={isCarried ? 52.8 : 54.8} r="4.1" fill="#5A133F" opacity="0.68" />
            <circle cx={isCarried ? 42.3 : 42.5} cy={isCarried ? 47.8 : 49.8} r={isCarried ? 2.9 : 2.6} fill="#FFFFFF" />
            <circle cx={isCarried ? 48.2 : 48.4} cy={isCarried ? 54.6 : 56.6} r="1.2" fill="#FFFFFF" opacity="0.78" />
            <path
              d="M30.8 51C34 41.2 50 39.6 54.8 49.6"
              stroke="#1E0E18"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M29.8 49.8L33.5 52"
              stroke="#1E0E18"
              strokeWidth="2.7"
              strokeLinecap="round"
            />

            {/* Mắt phải: nháy tinh nghịch (wink) hoặc mắt tròn 3D */}
            {isWink ? (
              <>
                <path
                  d="M66.8 52.6C72 46.5 82.8 46.5 88.2 51.6"
                  stroke="#1E0E18"
                  strokeWidth="3.7"
                  strokeLinecap="round"
                />
                <path
                  d="M90 49.2L86.6 51.5"
                  stroke="#1E0E18"
                  strokeWidth="2.7"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <ellipse cx="75.8" cy="52.6" rx="10.8" ry="11.2" fill="#FFFFFF" />
                <ellipse cx="75.8" cy="45.2" rx="9.2" ry="3.2" fill="#D5C8D8" opacity="0.4" />
                <circle cx={isCarried ? 74.8 : 74.6} cy={isCarried ? 51.2 : 53.1} r="7.4" fill="#1B0A14" />
                <circle cx={isCarried ? 74.8 : 74.6} cy={isCarried ? 52.8 : 54.8} r="4.1" fill="#5A133F" opacity="0.68" />
                <circle cx={isCarried ? 72 : 71.8} cy={isCarried ? 47.8 : 49.8} r={isCarried ? 2.9 : 2.6} fill="#FFFFFF" />
                <circle cx={isCarried ? 77.8 : 77.6} cy={isCarried ? 54.6 : 56.6} r="1.2" fill="#FFFFFF" opacity="0.78" />
                <path
                  d="M89.2 51C86 41.2 70 39.6 65.2 49.6"
                  stroke="#1E0E18"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  d="M90.2 49.8L86.5 52"
                  stroke="#1E0E18"
                  strokeWidth="2.7"
                  strokeLinecap="round"
                />
              </>
            )}
          </g>
        )}
      </g>

      {/* Miệng biểu cảm 3D */}
      {isCarried ? (
        <g>
          <ellipse cx="60" cy="68.5" rx="3.5" ry="4.1" fill="#9E0059" />
          <ellipse cx="60" cy="70.2" rx="2.1" ry="1.6" fill="#FF77B7" />
        </g>
      ) : isDropped ? (
        <path
          d="M52 66.8C56.2 71.2 63.8 71.2 68 66.8"
          stroke="#A50064"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      ) : isGreeting ? (
        <g>
          <path
            d="M47.8 64.8C53.6 67 66.4 67 72.2 64.8C71.4 72 66.2 75.6 60 75.6C53.8 75.6 48.6 72 47.8 64.8Z"
            fill="#9E0059"
          />
          <path
            d="M53.4 72.2C56.8 70.6 63.2 70.6 66.6 72.2C64.6 74.4 62.3 75.2 60 75.2C57.7 75.2 55.4 74.4 53.4 72.2Z"
            fill="#FF77B7"
          />
        </g>
      ) : isWink ? (
        <g>
          <path
            d="M51 66.6C56 70 64 70 68.8 66.4"
            stroke="#9E0059"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M62.5 68.3C65.4 67.2 68.9 69.3 69.2 72.6C69.4 75.4 66.1 77.2 63.2 75.5C61.3 74.4 60.6 70.5 62.5 68.3Z"
            fill={`url(#${uid}-tongue-3d)`}
          />
        </g>
      ) : isInspect ? (
        <ellipse cx="60" cy="68.5" rx="3.8" ry="4.2" fill="#9E0059" />
      ) : isBill ? (
        <path
          d="M54 67.5C57.6 69.8 62.4 69.8 66 67.5"
          stroke="#A50064"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M51.4 67.2C56 70.6 64 70.6 68.6 67.2"
          stroke="#A50064"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/**
 * Cánh tay trắng 3D mềm mượt (không viền 2D, vạch hồng ở cổ tay) vẽ sẵn tại đúng khớp vai trái (34, 88) hoặc phải (86, 88).
 */
function MoMo3DRestingArm({
  uid,
  side,
}: {
  uid: string;
  side: 'left' | 'right';
}) {
  if (side === 'left') {
    return (
      <g filter={`url(#${uid}-soft-shadow)`}>
        <path
          d="M36 85.5C29.5 87 22 93.5 18.6 102.8C16.2 109.2 17.2 117 22.8 118.4C27.2 119.5 31.2 116.2 32.8 110.5C34.2 105.6 35.8 100.8 38.2 95.5Z"
          fill={`url(#${uid}-limb-3d)`}
        />
        {/* Ngón cái 3D */}
        <ellipse cx="29.4" cy="111.5" rx="3.4" ry="4.4" transform="rotate(-18 29.4 111.5)" fill={`url(#${uid}-limb-3d)`} />
        {/* Vạch cổ tay hồng mận 3D */}
        <path
          d="M19.2 103.5C23.4 106.2 28.4 107.2 33.1 106.2"
          stroke="#B8006A"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M27.4 90.5C24.8 94.2 22.8 98.2 21.8 101.4"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.8"
        />
      </g>
    );
  }
  return (
    <g filter={`url(#${uid}-soft-shadow)`}>
      <path
        d="M84 85.5C90.5 87 98 93.5 101.4 102.8C103.8 109.2 102.8 117 97.2 118.4C92.8 119.5 88.8 116.2 87.2 110.5C85.8 105.6 84.2 100.8 81.8 95.5Z"
        fill={`url(#${uid}-limb-3d)`}
      />
      <ellipse cx="90.6" cy="111.5" rx="3.4" ry="4.4" transform="rotate(18 90.6 111.5)" fill={`url(#${uid}-limb-3d)`} />
      <path
        d="M100.8 103.5C96.6 106.2 91.6 107.2 86.9 106.2"
        stroke="#B8006A"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M92.6 90.5C95.2 94.2 97.2 98.2 98.2 101.4"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.72"
      />
    </g>
  );
}

export function MiraOrbIcon({
  size = 'md',
  behavior = 'idle',
  autoMode = 'full',
  isActive = false,
  className,
}: MiraOrbIconProps) {
  const reactId = useId();
  const uid = reactId.replace(/:/g, '');
  const [autoStepIndex, setAutoStepIndex] = useState(0);

  useEffect(() => {
    if (behavior !== 'auto' || size === 'sm') return;
    const cycle = autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE;
    const step = cycle[autoStepIndex % cycle.length];
    const timer = window.setTimeout(() => {
      setAutoStepIndex((prev) => (prev + 1) % cycle.length);
    }, step.durationMs);
    return () => window.clearTimeout(timer);
  }, [behavior, autoMode, autoStepIndex, size]);

  const activeBehavior: MiraMascotBehavior =
    size === 'sm'
      ? 'idle'
      : behavior === 'auto'
        ? (autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE)[
            autoStepIndex % (autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE).length
          ].behavior
        : behavior;

  // Cỡ nhỏ `sm`: Avatar tròn khuôn mặt Mascot MoMo 3D sắc nét cho header & tin nhắn
  if (size === 'sm') {
    return (
      <span
        data-mira-behavior="idle"
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-pink-50 to-white ring-1 ring-pink-200/80 shadow-[0_4px_10px_rgba(165,0,100,0.18)] select-none',
          'size-6',
          className
        )}
        aria-hidden="true"
      >
        <svg viewBox="10 4 100 90" className="size-[94%] overflow-visible" fill="none">
          <MoMo3DDefs uid={uid} />
          <MoMo3DHead uid={uid} activeBehavior="idle" compact />
        </svg>
      </span>
    );
  }

  const isLg = size === 'lg';
  const containerClass = isLg ? 'w-[90px] h-[108px]' : 'w-[54px] h-[65px]';
  const isInspect = activeBehavior === 'inspect';
  const isNote = activeBehavior === 'note';
  const isBill = activeBehavior === 'bill';
  const isGreeting = activeBehavior === 'greeting';
  const isWink = activeBehavior === 'wink';
  const isCarried = activeBehavior === 'carried';
  const isDropped = activeBehavior === 'dropped';

  return (
    <span
      data-mira-behavior={activeBehavior}
      className={cn(
        'relative isolate inline-flex shrink-0 items-center justify-center select-none',
        containerClass,
        className
      )}
      style={{ perspective: '300px' }}
      aria-hidden="true"
    >
      {/* Bóng tiếp xúc 3D mềm dưới chân (thu nhỏ mờ khi bị nhấc lơ lửng, dẹt ra khi đáp xuống) */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-0 rounded-full bg-[#7A0047]/22 blur-[4.5px] transition-all duration-200',
          isLg ? 'h-2.5 w-14' : 'h-1.5 w-9',
          isCarried && 'translate-y-1.5 scale-[0.55] opacity-40',
          isDropped && 'mira3d-dropped-shadow',
          !isCarried && isActive && 'scale-110 bg-[#D82D8B]/32'
        )}
      />

      {/* ====================================================================
          TẦNG 1: BACK LAYER (z-2) — Tay 3D với ra SAU LƯNG lấy & cất đạo cụ mượt mà
         ==================================================================== */}
      {(isInspect || isNote || isBill) && (
        <svg
          key={`back-${activeBehavior}`}
          viewBox="0 0 120 144"
          className="pointer-events-none absolute inset-0 z-[2] size-full overflow-visible"
          fill="none"
        >
          <MoMo3DDefs uid={uid} />
          {isInspect && (
            <g className="mira3d-inspect-back-arm" style={{ transformOrigin: '86px 88px' }}>
              <MoMo3DRestingArm uid={uid} side="right" />
              <g className="mira3d-inspect-back-prop">
                <circle
                  cx="98"
                  cy="92"
                  r="12.5"
                  fill={`url(#${uid}-lens-glass-3d)`}
                  stroke={`url(#${uid}-lens-rim-3d)`}
                  strokeWidth="3.2"
                />
                <rect x="94.8" y="103.5" width="6" height="12" rx="3" fill="#1E293B" />
              </g>
            </g>
          )}
          {isNote && (
            <>
              <g className="mira3d-note-back-left" style={{ transformOrigin: '34px 88px' }}>
                <MoMo3DRestingArm uid={uid} side="left" />
                <rect
                  className="mira3d-note-back-prop"
                  x="11"
                  y="92"
                  width="24"
                  height="20"
                  rx="4.5"
                  fill={`url(#${uid}-book-3d)`}
                />
              </g>
              <g className="mira3d-note-back-right" style={{ transformOrigin: '86px 88px' }}>
                <MoMo3DRestingArm uid={uid} side="right" />
                <rect
                  className="mira3d-note-back-prop"
                  x="93"
                  y="90"
                  width="5.5"
                  height="19"
                  rx="2.6"
                  fill={`url(#${uid}-pen-3d)`}
                />
              </g>
            </>
          )}
          {isBill && (
            <>
              <g className="mira3d-bill-back-left" style={{ transformOrigin: '34px 88px' }}>
                <MoMo3DRestingArm uid={uid} side="left" />
              </g>
              <g className="mira3d-bill-back-right" style={{ transformOrigin: '86px 88px' }}>
                <MoMo3DRestingArm uid={uid} side="right" />
                <g className="mira3d-bill-back-prop">
                  <path
                    d="M84 82H108V118L104 114.5L100 118L96 114.5L92 118L88 114.5L84 118Z"
                    fill={`url(#${uid}-bill-3d)`}
                  />
                  <rect x="88" y="87" width="16" height="3" rx="1.4" fill="#D82D8B" />
                  <rect x="88" y="93" width="12" height="2" rx="1" fill="#CBD5E1" />
                  <rect x="88" y="98" width="14" height="2" rx="1" fill="#CBD5E1" />
                </g>
              </g>
            </>
          )}
        </svg>
      )}

      {/* ====================================================================
          TẦNG 2: THÂN + ĐẦU + CHÂN + TAY NGHỈ 3D (z-10)
         ==================================================================== */}
      <span
        className={cn(
          'relative z-10 flex size-full items-center justify-center',
          isCarried
            ? 'mira3d-carry-swing'
            : isDropped
              ? 'mira3d-dropped-land'
              : isGreeting || isWink
                ? 'mira-body-greet-bounce'
                : activeBehavior === 'look'
                  ? 'mira-body-look-tilt'
                  : isInspect
                    ? 'mira-body-inspect-turn'
                    : isBill
                      ? 'mira3d-body-bill-nod'
                      : 'mira-body-float-3d'
        )}
      >
        <svg
          viewBox="0 0 120 144"
          className={cn(
            'size-full overflow-visible transition-[filter] duration-200',
            isCarried && 'mira3d-carry-body-sway',
            isActive
              ? 'drop-shadow-[0_10px_18px_rgba(216,45,139,0.34)]'
              : 'drop-shadow-[0_7px_13px_rgba(110,0,64,0.22)]'
          )}
          fill="none"
        >
          <MoMo3DDefs uid={uid} />

          {/* Thân bộ đồ phi hành gia trắng 3D (không viền 2D, tạo khối bằng radial/linear shading) */}
          <g className={isCarried ? 'mira3d-carry-pickup' : undefined}>
            {isCarried ? (
              /* Đôi chân duỗi cụp nhẹ đung đưa lơ lửng kiểu mèo con bị xách gáy */
              <g className="mira3d-carry-legs" style={{ transformOrigin: '60px 108px' }}>
                <path
                  d="M39 110L41.5 137.5C41.8 140.8 45.2 142.4 50.2 141.6C54.6 140.8 57.2 138.2 57.2 134.8L56.8 117Z"
                  fill={`url(#${uid}-limb-3d)`}
                />
                <path
                  d="M81 110L78.5 137.5C78.2 140.8 74.8 142.4 69.8 141.6C65.4 140.8 62.8 138.2 62.8 134.8L63.2 117Z"
                  fill={`url(#${uid}-limb-3d)`}
                />
                <path
                  d="M41.2 127.2C45.8 129.6 51.6 129.8 56.5 128.4"
                  stroke="#B50068"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M78.8 127.2C74.2 129.6 68.4 129.8 63.5 128.4"
                  stroke="#B50068"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <>
                {/* Chân trái 3D */}
                <path
                  d="M36 108L34 134.5C33.8 137.8 38.6 139.8 46.2 139.8C53.6 139.8 57.2 137.6 57.2 134.5L57.2 117Z"
                  fill={`url(#${uid}-limb-3d)`}
                />
                {/* Chân phải 3D */}
                <path
                  d="M84 108L86 134.5C86.2 137.8 81.4 139.8 73.8 139.8C66.4 139.8 62.8 137.6 62.8 134.5L62.8 117Z"
                  fill={`url(#${uid}-limb-3d)`}
                />
              </>
            )}
            {/* Bóng tiếp xúc giữa 2 đùi */}
            <ellipse cx="60" cy="119" rx="5.5" ry="6" fill="#A695B5" opacity="0.28" />

            {/* Thân áo trắng 3D bầu bĩnh */}
            <path
              d="M40 82.5C36.4 89.5 34.8 104 35.6 116.5C36 120 43.2 121.6 54.4 121.6L57.2 119.8C59 118.6 61 118.6 62.8 119.8L65.6 121.6C76.8 121.6 84 120 84.4 116.5C85.2 104 83.6 89.5 80 82.5Z"
              fill={`url(#${uid}-suit-3d)`}
            />
            {/* Bóng đổ mềm từ đầu 3D xuống cổ áo (ambient occlusion) */}
            <ellipse
              cx="60"
              cy="86.5"
              rx="22"
              ry="6"
              fill="#8E0052"
              opacity="0.24"
              filter={`url(#${uid}-blur-glow)`}
            />

            {/* Vạch cổ chân hồng mận 3D khi đứng bình thường (dày hơn vạch cổ tay) */}
            {!isCarried && (
              <>
                <path
                  d="M35.2 124.2C41.2 126.6 49.6 127 56.8 125.8"
                  stroke="#B50068"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                />
                <path
                  d="M84.8 124.2C78.8 126.6 70.4 127 63.2 125.8"
                  stroke="#B50068"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Nút Logo MoMo `m` 3D nổi khối giữa ngực */}
            <rect
              x="46.5"
              y="91.5"
              width="27"
              height="25"
              rx="7.5"
              fill={`url(#${uid}-logo-3d)`}
              filter={`url(#${uid}-soft-shadow)`}
            />
            <path
              d="M50.5 93.8H69.5"
              stroke="#FFB5DF"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M53 111.2V101.6C53 99.2 54.6 97.8 56.6 97.8C58.6 97.8 60 99.2 60 101.6V111.2M60 111.2V101.6C60 99.2 61.4 97.8 63.4 97.8C65.4 97.8 67 99.2 67 101.6V111.2"
              stroke="#FFFFFF"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Tay trái 3D mặc định, vẫy chào, buông thõng (carried) hoặc vung giữ thăng bằng (dropped) */}
          {!isNote && !isBill && (
            <g
              className={
                isCarried
                  ? 'mira3d-carry-arm-left'
                  : isDropped
                    ? 'mira3d-drop-arm-left'
                    : isGreeting
                      ? 'mira3d-wave-left'
                      : 'mira3d-arm-idle-left'
              }
              style={{ transformOrigin: '34px 88px' }}
            >
              <MoMo3DRestingArm uid={uid} side="left" />
            </g>
          )}

          {/* Tay phải 3D mặc định, vẫy wink, buông thõng (carried) hoặc vung giữ thăng bằng (dropped) */}
          {!isInspect && !isNote && !isBill && (
            <g
              className={
                isCarried
                  ? 'mira3d-carry-arm-right'
                  : isDropped
                    ? 'mira3d-drop-arm-right'
                    : isWink
                      ? 'mira3d-wave-right-wink'
                      : 'mira3d-arm-idle-right'
              }
              style={{ transformOrigin: '86px 88px' }}
            >
              <MoMo3DRestingArm uid={uid} side="right" />
            </g>
          )}

          {/* Phần Đầu 3D Soft-Clay */}
          <g className={isCarried ? 'mira3d-carry-pickup' : undefined}>
            <MoMo3DHead uid={uid} activeBehavior={activeBehavior} />
          </g>
        </svg>
      </span>

      {/* ====================================================================
          TẦNG 3: INNER ACTION LAYER (z-22) — Bút viết CHÍNH XÁC mặt trong sổ
         ==================================================================== */}
      {isNote && (
        <svg
          key={`inner-note-${activeBehavior}`}
          viewBox="0 0 120 144"
          className="pointer-events-none absolute inset-0 z-[22] size-full overflow-visible"
          fill="none"
        >
          <MoMo3DDefs uid={uid} />
          {/* Nhóm tay phải 3D + cây bút viết chính xác bên trong phạm vi x = 44..72 sau mép trên quyển sổ (y = 84) */}
          <g className="mira3d-note-pen-group" filter={`url(#${uid}-prop-shadow)`}>
            {/* Cánh tay phải vươn vào cầm thân bút */}
            <path
              d="M84 88C81 92 75 94.5 69.5 91.5C65.5 89.2 65.2 84.5 68.5 82C73 78.6 80 81.5 84 88Z"
              fill={`url(#${uid}-limb-3d)`}
            />
            <path
              d="M72.8 81.2C71.5 84.6 71.8 88.2 73.6 91.4"
              stroke="#B8006A"
              strokeWidth="3.1"
              strokeLinecap="round"
            />
            {/* Cây bút 3D nghiêng 28° với đầu ngòi đặt tại (58, 93) — NẰM SÂU PHÍA SAU MÉP TRÊN BÌA SỔ (y = 85)! */}
            <g transform="translate(60, 82) rotate(26)">
              {/* Đuôi tẩy bút hồng mận */}
              <rect x="-3.2" y="-16" width="6.4" height="4.2" rx="2" fill="#A50064" />
              {/* Thân bút vàng 3D */}
              <rect x="-3.2" y="-12.2" width="6.4" height="19" rx="1.6" fill={`url(#${uid}-pen-3d)`} />
              <rect x="-1.8" y="-11" width="1.6" height="16.5" rx="0.8" fill="#FEF3C7" opacity="0.85" />
              {/* Đầu gỗ + ngòi chì đen đặt ngay mặt trong quyển sổ */}
              <polygon points="-3.2,6.8 3.2,6.8 0,14.5" fill="#FDE68A" />
              <polygon points="-1.4,11.2 1.4,11.2 0,14.5" fill="#1E293B" />
            </g>
          </g>
        </svg>
      )}

      {/* ====================================================================
          TẦNG 4: FRONT PROPS LAYER (z-30) — Kính lúp áp đúng mắt / Bìa sổ hồng / Tờ Bill
         ==================================================================== */}
      {(isInspect || isNote || isBill) && (
        <svg
          key={`front-${activeBehavior}`}
          viewBox="0 0 120 144"
          className="pointer-events-none absolute inset-0 z-30 size-full overflow-visible"
          fill="none"
        >
          <MoMo3DDefs uid={uid} />

          {/* 1. KÍNH LÚP 3D: đặt tâm tròng kính ĐÚNG TÂM ĐÔI MẮT (60, 52), tay phải nắm cán kính lúp đồng bộ */}
          {isInspect && (
            <g className="mira3d-inspect-front" filter={`url(#${uid}-prop-shadow)`}>
              {/* Cánh tay phải 3D giơ từ vai phải (85, 88) nắm chặt cán kính lúp tại (74, 72) */}
              <path
                d="M84.5 88.5C90.5 85.5 92.8 77.5 87.2 71.8C83 67.5 76.2 66.8 72.5 70.5C69.2 73.8 70.8 79.4 75.5 82.8C78.8 85.2 81.2 87.6 84.5 88.5Z"
                fill={`url(#${uid}-limb-3d)`}
              />
              <path
                d="M78.2 70.2C76.2 74.2 76.5 78.6 79 82.4"
                stroke="#B8006A"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Cán kính lúp nối thẳng từ bàn tay (76, 74) tới vành kính (68, 62) */}
              <path
                d="M69 62.5L80.5 77.5"
                stroke={`url(#${uid}-lens-rim-3d)`}
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <path
                d="M70.5 64L78.5 74.5"
                stroke="#94A3B8"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Tròng kính lúp tròn 3D đặt ĐÚNG TÂM MẮT (60, 52) */}
              <circle
                cx="60"
                cy="52"
                r="16.5"
                fill={`url(#${uid}-lens-glass-3d)`}
                stroke={`url(#${uid}-lens-rim-3d)`}
                strokeWidth="3.8"
              />
              {/* Vệt sáng khúc xạ cong trên mặt kính lúp 3D */}
              <path
                d="M50 43.5C53.2 39.8 58.6 38.6 63.4 39.8"
                stroke="#FFFFFF"
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.92"
              />
              <circle cx="48.5" cy="48.2" r="1.8" fill="#FFFFFF" opacity="0.85" />
            </g>
          )}

          {/* 2. SỔ GHI CHÉP QUAY BÌA HỒNG RA NGOÀI (nội dung chỉ MIRA thấy): đặt gọn trước ngực y = 85..120 */}
          {isNote && (
            <g className="mira3d-note-front" filter={`url(#${uid}-prop-shadow)`}>
              {/* Bìa sổ hồng MoMo 3D ở chính giữa ngực dưới cằm (x = 34..84, y = 85..120 -> KHÔNG CHE MẮT!) */}
              <rect
                x="35"
                y="85"
                width="48"
                height="35"
                rx="7"
                fill={`url(#${uid}-book-3d)`}
              />
              {/* Mép trang giấy trắng hướng vào mặt MIRA hé lộ gọn dọc đỉnh sổ */}
              <rect x="38.5" y="87" width="41" height="4.2" rx="2" fill="#FFFFFF" opacity="0.96" />
              {/* Vệt bóng 3D & dấu tròn tinh tế trên bìa sau */}
              <circle cx="59" cy="104" r="6" fill="#FFFFFF" opacity="0.9" />
              <circle cx="59" cy="104" r="3" fill="#D82D8B" opacity="0.85" />
              <rect x="47" y="113.5" width="24" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.48" />
              {/* Cánh tay trái 3D ôm đỡ cạnh trái của quyển sổ */}
              <path
                d="M35 88.5C28.5 92.5 26.8 101.8 31.8 106.8C35.2 110.2 40.5 109.6 42.6 105.6C44.4 102.2 42.4 97.6 38.4 95.2C36.8 94.2 35.8 91.8 35 88.5Z"
                fill={`url(#${uid}-limb-3d)`}
              />
              <path
                d="M32.4 96.5C35.2 98.4 37.8 100.8 39.2 104.2"
                stroke="#B8006A"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* 3. HOẠT ẢNH MỚI — MÓC BILL TỪ SAU LƯNG RA & NHÌN BILL (đặt gọn trước ngực y = 81..126, 2 tay giữ 2 mép!) */}
          {isBill && (
            <g className="mira3d-bill-front" filter={`url(#${uid}-prop-shadow)`}>
              {/* Tờ hóa đơn / bill giấy trắng răng cưa 3D (x = 37..83, y = 81..126) */}
              <path
                d="M37 84L41.5 81L46 84L50.5 81L55 84L59.5 81L64 84L68.5 81L73 84L77.5 81L83 84V123L78.5 126L74 123L69.5 126L65 123L60.5 126L56 123L51.5 126L47 123L42.5 126L37 123Z"
                fill={`url(#${uid}-bill-3d)`}
              />
              {/* Dải tiêu đề hồng MoMo trên đầu tờ bill */}
              <rect x="43" y="88" width="34" height="4.6" rx="2.3" fill={`url(#${uid}-logo-3d)`} />
              {/* Các dòng chi tiết hóa đơn & số tiền */}
              <rect x="43" y="96.5" width="20" height="2.6" rx="1.3" fill="#94A3B8" />
              <rect x="67" y="96.5" width="10" height="2.6" rx="1.3" fill="#D82D8B" />
              <rect x="43" y="102.5" width="16" height="2.6" rx="1.3" fill="#CBD5E1" />
              <rect x="65" y="102.5" width="12" height="2.6" rx="1.3" fill="#94A3B8" />
              <rect x="43" y="108.5" width="22" height="2.6" rx="1.3" fill="#CBD5E1" />
              {/* Đường nét đứt tổng tiền */}
              <line
                x1="43"
                y1="114.2"
                x2="77"
                y2="114.2"
                stroke="#F472B6"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              <rect x="43" y="117.2" width="14" height="3.2" rx="1.5" fill="#475569" />
              <rect x="62" y="117.2" width="15" height="3.2" rx="1.5" fill="#A50064" />

              {/* Hai bàn tay trắng 3D cầm chặt 2 mép trái & phải của tờ bill */}
              <path
                d="M35 88C28 92 26.8 100.8 31.6 105.6C35 109 39.8 108.2 41.4 104.2C42.8 100.8 40.6 96.4 37.2 94.2Z"
                fill={`url(#${uid}-limb-3d)`}
              />
              <path
                d="M31.8 95.8C34.5 97.6 36.8 99.8 38.2 103"
                stroke="#B8006A"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 88C92 92 93.2 100.8 88.4 105.6C85 109 80.2 108.2 78.6 104.2C77.2 100.8 79.4 96.4 82.8 94.2Z"
                fill={`url(#${uid}-limb-3d)`}
              />
              <path
                d="M88.2 95.8C85.5 97.6 83.2 99.8 81.8 103"
                stroke="#B8006A"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          )}
        </svg>
      )}
    </span>
  );
}
