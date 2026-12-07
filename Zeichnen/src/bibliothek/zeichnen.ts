import p5 from 'p5';

/*
 * Zeichenbibliothek für main.js
 *
 * Koordinatensystem: Der Ursprung (0|0) liegt unten links,
 * die x-Achse zeigt nach rechts, die y-Achse nach OBEN (wie in Mathe).
 * Eine Einheit entspricht einem Pixel.
 *
 * Alle Zeichenbefehle werden gesammelt und bei jeder Größenänderung
 * des Fensters komplett neu gezeichnet.
 */

// ---------------------------------------------------------------------------
// Einstellungen
// ---------------------------------------------------------------------------

/** Platz links (für die y-Beschriftung) und unten (für die x-Beschriftung) */
const RAND_LINKS = 40;
const RAND_UNTEN = 24;

const RASTER_FEIN = 10;
const RASTER_GROB = 50;
const FARBE_RASTER_FEIN = '#f5f5f5';
const FARBE_RASTER_GROB = '#e6e6e6';
const FARBE_ACHSEN = '#d0d0d0';
const FARBE_BESCHRIFTUNG = '#b4b4b4';

const STRICHSTAERKE = 2;
const STANDARDFARBE = '#000000';

// ---------------------------------------------------------------------------
// Interner Zustand
// ---------------------------------------------------------------------------

type Befehl = (p: p5) => void;

const befehle: Befehl[] = [];

const maus = {
  x: 0,
  y: 0,
  /** Blickrichtung in Grad, 0 = nach rechts, 90 = nach oben */
  richtung: 0,
  zeichnet: false,
  farbe: STANDARDFARBE,
  benutzt: false,
};

let instanz: p5 | undefined;

function befehlHinzufuegen(befehl: Befehl): void {
  befehle.push(befehl);
  instanz?.redraw();
}

// ---------------------------------------------------------------------------
// Prüfungen mit verständlichen Fehlermeldungen
// ---------------------------------------------------------------------------

const farbTestKontext = document.createElement('canvas').getContext('2d')!;

/**
 * Prüft, ob `farbe` eine gültige CSS-Farbe ist, und wandelt sie in eine
 * Schreibweise um, die p5 sicher versteht (#rrggbb oder rgba(...)).
 */
function pruefeFarbe(farbe: unknown, funktion: string): string | undefined {
  if (typeof farbe !== 'string' || !CSS.supports('color', farbe)) {
    console.error(
      `${funktion}: ${JSON.stringify(farbe)} ist keine gültige Farbe. ` +
        `Beispiele: "red", "lightblue", "#ff8800", "rgb(0, 128, 255)".`,
    );
    return undefined;
  }
  farbTestKontext.fillStyle = '#000000';
  farbTestKontext.fillStyle = farbe;
  return farbTestKontext.fillStyle as string;
}

function pruefeZahlen(funktion: string, werte: Record<string, unknown>): boolean {
  for (const [name, wert] of Object.entries(werte)) {
    if (typeof wert !== 'number' || !Number.isFinite(wert)) {
      console.error(`${funktion}: "${name}" muss eine Zahl sein, ist aber ${JSON.stringify(wert)}.`);
      return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Formen
// ---------------------------------------------------------------------------

/**
 * Zeichnet eine Linie von (x1|y1) nach (x2|y2).
 *
 * @example Linie(50, 50, 200, 120);
 */
export function Linie(x1: number, y1: number, x2: number, y2: number): void {
  if (!pruefeZahlen('Linie', { x1, y1, x2, y2 })) return;
  befehlHinzufuegen((p) => {
    p.stroke(STANDARDFARBE);
    p.line(x1, y1, x2, y2);
  });
}

/**
 * Zeichnet einen Kreis mit Mittelpunkt (x|y) und dem angegebenen Radius.
 *
 * @param fuellfarbe optional, eine CSS-Farbe wie "red", "#ff8800" oder "rgb(0, 128, 255)"
 * @example Kreis(300, 200, 40);
 * @example Kreis(300, 200, 40, "orange");
 */
export function Kreis(x: number, y: number, radius: number, fuellfarbe?: string): void {
  if (!pruefeZahlen('Kreis', { x, y, radius })) return;
  const fuellung = fuellfarbe === undefined ? undefined : pruefeFarbe(fuellfarbe, 'Kreis');
  if (fuellfarbe !== undefined && fuellung === undefined) return;
  befehlHinzufuegen((p) => {
    p.stroke(STANDARDFARBE);
    if (fuellung) p.fill(fuellung);
    else p.noFill();
    p.circle(x, y, 2 * radius);
  });
}

/**
 * Zeichnet ein Rechteck. (x|y) ist die linke untere Ecke.
 *
 * @param fuellfarbe optional, eine CSS-Farbe wie "red", "#ff8800" oder "rgb(0, 128, 255)"
 * @example Rechteck(100, 250, 120, 60);
 * @example Rechteck(100, 250, 120, 60, "lightblue");
 */
export function Rechteck(
  x: number,
  y: number,
  breite: number,
  hoehe: number,
  fuellfarbe?: string,
): void {
  if (!pruefeZahlen('Rechteck', { x, y, breite, hoehe })) return;
  const fuellung = fuellfarbe === undefined ? undefined : pruefeFarbe(fuellfarbe, 'Rechteck');
  if (fuellfarbe !== undefined && fuellung === undefined) return;
  befehlHinzufuegen((p) => {
    p.stroke(STANDARDFARBE);
    if (fuellung) p.fill(fuellung);
    else p.noFill();
    p.rect(x, y, breite, hoehe);
  });
}

// ---------------------------------------------------------------------------
// Maus (Turtle-Grafik)
// ---------------------------------------------------------------------------

/**
 * Die Maus beginnt zu zeichnen: Ab jetzt hinterlässt sie bei MausVor eine Spur.
 * Mit x und y wird sie vorher an diese Stelle gesetzt (ohne Spur).
 * Am Anfang sitzt die Maus bei (0|0) und schaut nach rechts.
 *
 * @example MausStart();          // an der aktuellen Stelle losmalen
 * @example MausStart(200, 100);  // nach (200|100) springen und losmalen
 */
export function MausStart(x?: number, y?: number): void {
  if (x !== undefined || y !== undefined) {
    if (!pruefeZahlen('MausStart', { x, y })) return;
    maus.x = x!;
    maus.y = y!;
  }
  maus.zeichnet = true;
  maus.benutzt = true;
  instanz?.redraw();
}

/**
 * Teleportiert die Maus nach (x|y), ohne eine Spur zu hinterlassen.
 * Mit `richtung` (in Grad) schaut sie danach in diese Richtung:
 * 0 = rechts, 90 = oben, 180 = links, 270 = unten.
 * Ob die Maus danach zeichnet, ändert sich nicht.
 *
 * @example MausZu(200, 100);
 * @example MausZu(200, 100, 90);  // nach (200|100), Blick nach oben
 */
export function MausZu(x: number, y: number, richtung?: number): void {
  if (!pruefeZahlen('MausZu', { x, y })) return;
  if (richtung !== undefined) {
    if (!pruefeZahlen('MausZu', { richtung })) return;
    maus.richtung = richtung % 360;
  }
  maus.x = x;
  maus.y = y;
  maus.benutzt = true;
  instanz?.redraw();
}

/**
 * Die Maus läuft die angegebene Strecke in ihre Blickrichtung.
 * Negative Werte lassen sie rückwärts laufen.
 *
 * @example MausVor(100);
 */
export function MausVor(strecke: number): void {
  if (!pruefeZahlen('MausVor', { strecke })) return;
  const winkel = (maus.richtung * Math.PI) / 180;
  const x1 = maus.x;
  const y1 = maus.y;
  const x2 = x1 + Math.cos(winkel) * strecke;
  const y2 = y1 + Math.sin(winkel) * strecke;
  maus.x = x2;
  maus.y = y2;
  maus.benutzt = true;
  if (maus.zeichnet) {
    const farbe = maus.farbe;
    befehlHinzufuegen((p) => {
      p.stroke(farbe);
      p.line(x1, y1, x2, y2);
    });
  } else {
    instanz?.redraw();
  }
}

/**
 * Die Maus dreht sich um den angegebenen Winkel (in Grad).
 * Positive Werte drehen nach links (gegen den Uhrzeigersinn),
 * negative Werte nach rechts (im Uhrzeigersinn).
 *
 * @example MausDrehen(90);   // Linksdrehung
 * @example MausDrehen(-90);  // Rechtsdrehung
 */
export function MausDrehen(winkel: number): void {
  if (!pruefeZahlen('MausDrehen', { winkel })) return;
  maus.richtung = (maus.richtung + winkel) % 360;
  maus.benutzt = true;
  instanz?.redraw();
}

/**
 * Die Maus hört auf zu zeichnen: Bei MausVor bewegt sie sich weiter,
 * hinterlässt aber keine Spur mehr – bis zum nächsten MausStart.
 *
 * @example MausStop();
 */
export function MausStop(): void {
  maus.zeichnet = false;
  instanz?.redraw();
}

/**
 * Legt die Farbe fest, in der die Maus ab jetzt zeichnet.
 *
 * @param farbe eine CSS-Farbe wie "red", "#ff8800" oder "rgb(0, 128, 255)"
 * @example SetzeMausFarbe("red");
 */
export function SetzeMausFarbe(farbe: string): void {
  const geprueft = pruefeFarbe(farbe, 'SetzeMausFarbe');
  if (geprueft === undefined) return;
  maus.farbe = geprueft;
  instanz?.redraw();
}

// ---------------------------------------------------------------------------
// Darstellung mit p5
// ---------------------------------------------------------------------------

/** Rechnet Mathe-Koordinaten (y nach oben) in Bildschirm-Koordinaten um. */
function nachBildschirm(p: p5, x: number, y: number): [number, number] {
  return [RAND_LINKS + x, p.height - RAND_UNTEN - y];
}

function zeichneKoordinatensystem(p: p5): void {
  const xMax = p.width - RAND_LINKS;
  const yMax = p.height - RAND_UNTEN;

  p.push();
  p.strokeWeight(1);

  // feines Raster
  p.stroke(FARBE_RASTER_FEIN);
  for (let x = RASTER_FEIN; x <= xMax; x += RASTER_FEIN) {
    if (x % RASTER_GROB === 0) continue;
    const [sx] = nachBildschirm(p, x, 0);
    p.line(sx, 0, sx, p.height - RAND_UNTEN);
  }
  for (let y = RASTER_FEIN; y <= yMax; y += RASTER_FEIN) {
    if (y % RASTER_GROB === 0) continue;
    const [, sy] = nachBildschirm(p, 0, y);
    p.line(RAND_LINKS, sy, p.width, sy);
  }

  // grobes Raster
  p.stroke(FARBE_RASTER_GROB);
  for (let x = RASTER_GROB; x <= xMax; x += RASTER_GROB) {
    const [sx] = nachBildschirm(p, x, 0);
    p.line(sx, 0, sx, p.height - RAND_UNTEN);
  }
  for (let y = RASTER_GROB; y <= yMax; y += RASTER_GROB) {
    const [, sy] = nachBildschirm(p, 0, y);
    p.line(RAND_LINKS, sy, p.width, sy);
  }

  // Achsen
  p.stroke(FARBE_ACHSEN);
  const [ox, oy] = nachBildschirm(p, 0, 0);
  p.line(ox, 0, ox, oy);
  p.line(ox, oy, p.width, oy);

  // Beschriftung
  p.noStroke();
  p.fill(FARBE_BESCHRIFTUNG);
  p.textSize(11);
  p.textFont('system-ui, sans-serif');

  p.textAlign(p.CENTER, p.TOP);
  for (let x = 0; x <= xMax; x += RASTER_GROB) {
    const [sx, sy] = nachBildschirm(p, x, 0);
    p.text(String(x), sx, sy + 6);
  }

  p.textAlign(p.RIGHT, p.CENTER);
  for (let y = RASTER_GROB; y <= yMax; y += RASTER_GROB) {
    const [sx, sy] = nachBildschirm(p, 0, y);
    p.text(String(y), sx - 6, sy);
  }

  p.pop();
}

function zeichneMaus(p: p5): void {
  p.push();
  p.translate(maus.x, maus.y);
  p.rotate((maus.richtung * Math.PI) / 180);
  p.stroke(maus.farbe);
  p.strokeWeight(1.5);
  if (maus.zeichnet) p.fill(maus.farbe);
  else p.fill(255);
  p.triangle(10, 0, -6, 6, -6, -6);
  p.pop();
}

new p5((p: p5) => {
  p.setup = () => {
    p.createCanvas(p.windowWidth, p.windowHeight);
    p.noLoop();
    instanz = p;
  };

  p.windowResized = () => {
    p.resizeCanvas(p.windowWidth, p.windowHeight);
  };

  p.draw = () => {
    p.background(255);
    zeichneKoordinatensystem(p);

    // Mathe-Koordinaten: Ursprung unten links, y nach oben
    p.push();
    p.translate(RAND_LINKS, p.height - RAND_UNTEN);
    p.scale(1, -1);
    p.strokeWeight(STRICHSTAERKE);
    for (const befehl of befehle) {
      p.push();
      befehl(p);
      p.pop();
    }
    if (maus.benutzt) zeichneMaus(p);
    p.pop();
  };
});
