/**
 * PixelAvatar — 11×11 pixel-art SVG avatar.
 * Each avatar is defined by a cell-string encoding hair/skin/accent/etc.
 * Exactly ported from .design-handoff/project/shared/pages-agents-editor.jsx
 */

const PX = 11;

interface AvatarDef {
  id: string;
  bg: string;
  skin: string;
  hair: string;
  accent: string;
  cells: string;
  group: string;
}

export const AVATAR_DEFS: AvatarDef[] = [
  // --- Existing Avatars ---
  {
    id: "farmer",
    bg: "#D9F0D5",
    skin: "#F5C9A1",
    hair: "#5C7C3A",
    accent: "#7B5C3A",
    group: "pixel",
    cells:
      "h h h h h h . . . . . , h h h h h h h h . . . , h h h h h h h h h . . , . s s s s s s s s . . , . s a s s s s a s s . , . s s s s s s s s s . , . s s o s s o s s s . , . s s s s s s s s s . , . s s b b b b s s s . , . . s s s s s s s . . , . . a a a a a a a . .",
  },
  {
    id: "redhat",
    bg: "#FAD0D5",
    skin: "#E94B3C",
    hair: "#4F4F4F",
    accent: "#F4C430",
    group: "pixel",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , h h h h h h h h h . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s s o s s s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . . a a a a a . . . . , . . a a a a a . . . .",
  },
  {
    id: "ninja",
    bg: "#C9D6E0",
    skin: "#F2C9A1",
    hair: "#1A1A1A",
    accent: "#3A3A3A",
    group: "adv",
    cells:
      ". h h h h h h h . . . , h h h h h h h h h . . , h h h h h h h h h . . , h h s s s s s h h . . , . s a s s s a s . . . , . s s s s s s s . . . , . s o s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "teal",
    bg: "#D5EAE8",
    skin: "#F2C9A1",
    hair: "#1F4F4A",
    accent: "#2C736B",
    group: "adv",
    cells:
      ". . h h h h h h . . . , . h h h h h h h h . . , h h h h h h h h h h . , h h s s s s s h h . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . a a a s s a a a . . , . a a a a a a a a . . , . a a a a a a a a . .",
  },
  {
    id: "silver",
    bg: "#D8DCE0",
    skin: "#F2C9A1",
    hair: "#9AA0A6",
    accent: "#3F4A52",
    group: "adv",
    cells:
      ". . h h h h h h . . . , . h h h h h h h h . . , . h h h h h h h h . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . . a a a a a . . . . , . . a a a a a . . . .",
  },
  {
    id: "purple",
    bg: "#E6D7E9",
    skin: "#F2C9A1",
    hair: "#7B4DA8",
    accent: "#3A2A4A",
    group: "bot",
    cells:
      ". h h h h h h . . . . , h h h h h h h h h . . , h h h h h h h h h . . , h h s s s s s . . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . a a s s s a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "tie",
    bg: "#FCEBD8",
    skin: "#F2C9A1",
    hair: "#4F3A2A",
    accent: "#C72B3A",
    group: "lore",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . s s a a a s s . . . , . . . a a a . . . . . , . . . a a a . . . . .",
  },
  {
    id: "glasses",
    bg: "#CDE3EE",
    skin: "#E0B68B",
    hair: "#6E6E6E",
    accent: "#3A3A3A",
    group: "bot",
    cells:
      ". h h h h h h h . . . , h h h h h h h h h . . , h h h h h h h h h . . , . s s s s s s s . . . , a a a s s a a a . . . , a o a s s a o a . . . , a a a s s a a a . . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . . a a a a a . . . .",
  },
  {
    id: "youth",
    bg: "#D6EAF5",
    skin: "#F2C9A1",
    hair: "#5C3F2A",
    accent: "#3F6B8E",
    group: "pixel",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . . a a a a a . . . . , . . a a a a a . . . .",
  },

  // --- 5 New Pixel Avatars ---
  {
    id: "chef",
    bg: "#FFF5EE",
    skin: "#F5C9A1",
    hair: "#FFFFFF",
    accent: "#D9383A",
    group: "pixel",
    cells:
      ". . h h h h h . . . . , . . h h h h h . . . . , . . h h h h h . . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a s s s a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "detective",
    bg: "#E0EEEE",
    skin: "#F3D2C1",
    hair: "#5C4033",
    accent: "#708090",
    group: "pixel",
    cells:
      "h h h h h h h h h . . , . h h h h h h h . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . . a a a a a . . . . , . . a a a a a . . . .",
  },
  {
    id: "doctor",
    bg: "#F0F8FF",
    skin: "#F5D6B6",
    hair: "#8EE5EE",
    accent: "#C0C0C0",
    group: "pixel",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s s a a a s s . . . , . s a o s a o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "artist",
    bg: "#FFEFDB",
    skin: "#F2C9A1",
    hair: "#CD3700",
    accent: "#2A2A2A",
    group: "pixel",
    cells:
      ". h h h h h h h . . . , . . . . h . . . . . . , . s s s s s s s . . . , . s a s s s a s . . . , . s s s s s s s . . . , . s s o s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a a s s a a a . . , . a a a a a a a a . . , . a a a a a a a a . .",
  },
  {
    id: "scholar",
    bg: "#F5F5F5",
    skin: "#EED5D2",
    hair: "#1A1A1A",
    accent: "#104E8B",
    group: "pixel",
    cells:
      "h h h h h h h h h h h , . . . h . . . . . . , . . h h h h h . . . . , . s s s s s s s . . . , a a a s s a a a . . . , a o a s s a o a . . . , a a a s s a a a . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },

  // --- 5 New Adventure Avatars ---
  {
    id: "wizard",
    bg: "#EAE6F8",
    skin: "#F3D2C1",
    hair: "#EAEAEA",
    accent: "#68228B",
    group: "adv",
    cells:
      ". . . . h . . . . . . , . . . h h h . . . . . , . . h h h h h . . . . , . h h h h h h h . . . , . s s s s s s s . . . , . s o s s s o s . . . , . s s s h s s s . . . , . s h h h h h s . . . , . a a h h h a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "pirate",
    bg: "#FDF5E6",
    skin: "#E0B68B",
    hair: "#1F1F1F",
    accent: "#B22222",
    group: "adv",
    cells:
      ". h h h h h h h . . . , h h h h h h h h h . . , . a a a a a a a . . . , . s s s s s s s . . . , . s a s s s o s . . . , . s s s s s s s . . . , . s s o s s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . . a a a a a . . . . , . . a a a a a . . . .",
  },
  {
    id: "ranger",
    bg: "#E8F5E9",
    skin: "#F2C9A1",
    hair: "#2E8B57",
    accent: "#1E6B38",
    group: "adv",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , h h s s s s s h h . . , h s s s s s s s h . . , . s a s s s a s . . . , . s s s s s s s . . . , . s o s s s o s . . . , . a s s s s s a . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "miner",
    bg: "#FFFDE7",
    skin: "#C19A6B",
    hair: "#FFD700",
    accent: "#FFFFAA",
    group: "adv",
    cells:
      ". . h h h h h . . . . , . h h a a a h h . . . , . h h a b a h h . . . , . s s s s s s s . . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "pharaoh",
    bg: "#FFF8DC",
    skin: "#E0B68B",
    hair: "#1C1C1C",
    accent: "#D4AF37",
    group: "adv",
    cells:
      "h h h h h h h h h h h , h a h a h a h a h a h , h a s s s s s a h . . , h s s a s a s s h . . , . s s o s o s s . . . , . s s s s s s s . . . , . s s s a s s s . . . , . s s a a a s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },

  // --- 6 New Bot Avatars ---
  {
    id: "cyberpunk",
    bg: "#1A102F",
    skin: "#FFFFFF",
    hair: "#00FF66",
    accent: "#FF007F",
    group: "bot",
    cells:
      ". h h h h h h . . . . , h h h h h h h h . . . , h s s s s s s h . . . , . a a a s a a a . . . , . a o a s a o a . . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s b b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "alien",
    bg: "#122015",
    skin: "#66FF66",
    hair: "#FFCC00",
    accent: "#FF3333",
    group: "bot",
    cells:
      ". . . . h . . . . . . , . . . . h . . . . . . , . . h h h h h . . . . , . s s s s s s s . . . , . s s s a s s s . . . , . s s a o a s s . . . , . s s s a s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "steam",
    bg: "#ECEBE4",
    skin: "#8B864E",
    hair: "#B8860B",
    accent: "#CD853F",
    group: "bot",
    cells:
      ". . h h h h h . . . . , . h h h h h h h . . . , h h s s s s s h h . . , . s a a s s s s . . . , . s a o a s s s . . . , . s a a s s s s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "gundam",
    bg: "#ECEFF1",
    skin: "#708090",
    hair: "#FFFFFF",
    accent: "#FF3030",
    group: "bot",
    cells:
      "h . . . . . . . . . h , . h . . . . . . . h . , . . h h h h h . . . . , . s s s s s s s . . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "quantum",
    bg: "#0A192F",
    skin: "#003366",
    hair: "#99FFFF",
    accent: "#CCFF00",
    group: "bot",
    cells:
      ". . h h h h h . . . . , . h a a a a a h . . . , h a s s s s s a h . . , h a s h s h s a h . . , . s s o s o s s . . . , . s s s s s s s . . . , . s a a a a a s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "visor",
    bg: "#101010",
    skin: "#3A3A3A",
    hair: "#1A1A1A",
    accent: "#FF0000",
    group: "bot",
    cells:
      ". h h h h h h h . . . , h h h h h h h h h . . , h s s s s s s s h . . , . s s s s s s s . . . , a a a a a a a a a . . , a o o o o o o o a . . , a a a a a a a a a . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s s s s s s . . . , . . a a a a a . . . .",
  },

  // --- 7 New Lorelei Avatars ---
  {
    id: "mermaid",
    bg: "#E0F7FA",
    skin: "#F5C9A1",
    hair: "#00BCD4",
    accent: "#FFD700",
    group: "lore",
    cells:
      ". . a a a a a . . . . , . h h h h h h h . . . , h h h h h h h h h . . , h h s s s s s h h . . , . s o s s s o s . . . , . s s s s s s s . . . , h s s s s s s s h . . , h s s b b b s s h . . , . h a a a a a h . . . , . h h h h h h h . . . , . h h h h h h h . . .",
  },
  {
    id: "vampire",
    bg: "#2C0C14",
    skin: "#F5D6B6",
    hair: "#E6E6E6",
    accent: "#CD2626",
    group: "lore",
    cells:
      ". h h h h h h h . . . , h h h h h h h h h . . , h h s s s s s h h . . , . s a s s s a s . . . , . s a o s s a o s . . , . s s s s s s s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "angel",
    bg: "#FFFDF0",
    skin: "#F3D2C1",
    hair: "#FFD700",
    accent: "#F0F0F0",
    group: "lore",
    cells:
      ". . a a a a a . . . . , . . . . . . . . . . . , . h h h h h h h . . . , h h h h h h h h h . . , h h s s s s s h h . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "elf",
    bg: "#F1F8E9",
    skin: "#F2C9A1",
    hair: "#4CAF50",
    accent: "#81C784",
    group: "lore",
    cells:
      ". . a a a a a . . . . , . h h h h h h h . . . , h h h h h h h h h . . , s h s s s s s h s . . , s s o s s s o s s . . , . s s s s s s s . . . , . s s s b b s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "queen",
    bg: "#F3E5F5",
    skin: "#F3D2C1",
    hair: "#FAFAFA",
    accent: "#1E88E5",
    group: "lore",
    cells:
      ". . a a a a a . . . . , . . a s a s a . . . . , . h h h h h h h . . . , h h h h h h h h h . . , h h s s s s s h h . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "demon",
    bg: "#3E2723",
    skin: "#F5C9A1",
    hair: "#FF4081",
    accent: "#212121",
    group: "lore",
    cells:
      "a . . . . . . . . . a , a a . . . . . . . a a , . h h h h h h h . . . , h h h h h h h h h . . , h h s s s s s h h . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
  {
    id: "valkyrie",
    bg: "#ECEFF1",
    skin: "#F2C9A1",
    hair: "#FFF176",
    accent: "#90A4AE",
    group: "lore",
    cells:
      "a . . . . . . . . . a , a a h h h h h h a a , . a h h h h h a . . . , . h s s s s s h . . . , . s o s s s o s . . . , . s s s s s s s . . . , . s s s b b s s . . . , . s s s s s s s . . . , . a a a a a a a . . . , . a a a a a a a . . . , . a a a a a a a . . .",
  },
];

interface PixelAvatarProps {
  id?: string;
  size?: number;
  ring?: boolean;
  dim?: boolean;
}

function colorOf(c: string, def: AvatarDef): string | null {
  if (c === "h") {return def.hair;}
  if (c === "s") {return def.skin;}
  if (c === "a") {return def.accent;}
  if (c === "o") {return "#1A1A1A";}
  if (c === "b") {return "#FFFFFF";}
  return null;
}

export function PixelAvatar({ id = "farmer", size = 56, ring = false, dim = false }: PixelAvatarProps) {
  const def = AVATAR_DEFS.find((a) => a.id === id) ?? AVATAR_DEFS[0];
  const rows = def.cells.split(",").map((r) => r.trim().split(/\s+/));
  const className = ["pxava", ring ? "is-ring" : "", dim ? "is-dim" : ""].filter(Boolean).join(" ");

  return (
    <span
      className={className}
      style={{ width: size, height: size, background: def.bg }}
    >
      <svg
        viewBox={`0 0 ${PX} ${PX}`}
        width={size}
        height={size}
        shapeRendering="crispEdges"
        style={{ display: "block" }}
      >
        {rows.map((row, y) =>
          row.map((c, x) => {
            const fill = colorOf(c, def);
            if (!fill) {return null;}
            return <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fill} />;
          }),
        )}
      </svg>
    </span>
  );
}
