// The on-screen HUD: the game's name and the tutorial at the top middle, the hotbar at the bottom
// middle, the zone name when you walk into a new zone; the buttons round the edges and their windows
// (Shop, Index, Trade, Eggs, Phones, Troll, the free egg) are in Hud3.jsx.

import { useEffect, useState } from 'react';
import { useUi } from './store.js';
import { uiStore } from './store.js';
import { bloxity } from '../bloxity/bloxity.js';
import { OfflineCash } from './Rewards.jsx';
import { petIcon } from './petIcons.js';
import { GAME_NAME } from '../shared/gameData.js';
import './hud.css';
import './popups.css';
import './fx3d.css';
import GearShop from './GearShop.jsx';
import { TrailsShop, SellStall, FreeChest, CrateWin, PhoneShop } from './StallPopups.jsx';
import { LuckyWheel } from './LuckyWheel.jsx';
import { Look3D } from './shopArt.jsx';
import { SpeedShop, EventPopup, SpinReel, GotPhones } from './Popups2.jsx';
import { GEAR_BY_ID } from '../game/systems/shopData.js';
import './hud2.css';
import { HudLeft, HudStats, HudRight, NightTimer, Shop3, Index3, GrowingEggs, ActiveList, TrollShop, FreeEgg, Trade, Achievements } from './Hud3.jsx';
import { ACHIEVEMENT_BY_KEY } from '../shared/achievements.js';

// "Achievement unlocked!": a gold banner at the top middle for a few seconds
function AchievementPop({ pop }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!pop) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 4200);
    return () => clearTimeout(t);
  }, [pop?.at]);
  const a = pop && ACHIEVEMENT_BY_KEY[pop.key];
  if (!a || !show) return null;
  return (
    <div className={`ach-pop ${a.rarity}`} key={pop.at} onClick={() => { uiStore.set({ popup: 'achievements' }); setShow(false); }}>
      <i>{a.icon}</i>
      <span><small>ACHIEVEMENT UNLOCKED!{pop.more > 0 ? ` (+${pop.more} more)` : ''}</small><b>{a.name}</b><em>{a.desc}</em></span>
    </div>
  );
}


// The lighting that gives every icon its 3D look: a soft bevel lit from the top left (a specular
// highlight on the rounded edges) and an extruded dark edge underneath with a soft shadow.
function Fx3dDefs() {
  return (
    <svg className="fx-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <filter id="fx3d" x="-25%" y="-25%" width="150%" height="160%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="4.5" specularConstant="0.95" specularExponent="18" lightingColor="#ffffff" result="spec">
            <feDistantLight azimuth="225" elevation="52" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.7" k4="0" result="lit" />
          <feOffset in="SourceAlpha" dy="3.5" result="edgeOff" />
          <feFlood floodColor="#16131f" floodOpacity="0.85" />
          <feComposite in2="edgeOff" operator="in" result="edge" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="soft" />
          <feOffset in="soft" dy="7" result="softOff" />
          <feFlood floodColor="#000000" floodOpacity="0.35" />
          <feComposite in2="softOff" operator="in" result="shadow" />
          <feMerge><feMergeNode in="shadow" /><feMergeNode in="edge" /><feMergeNode in="lit" /></feMerge>
        </filter>
      </defs>
    </svg>
  );
}

const fmt = (n) => {
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${Math.floor(n)}`;
};

function ZoneToast({ zone }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!zone) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 3500);
    return () => clearTimeout(t);
  }, [zone?.at]);
  if (!zone || !show) return null;
  return (
    <div className="zone-toast" key={zone.at}>
      <small>ZONE {zone.id}</small>
      <b>{zone.name.toUpperCase()}</b>
      {zone.strength > 0 && <span>Recommended: 💪 {fmt(zone.strength)} Strength</span>}
    </div>
  );
}

// The window an upgrade board opens: what the next level gives, its price and a buy button.
function UpgradePanel({ upgrade, onBuy, onClose }) {
  if (!upgrade) return null;
  return (
    <div className="upgrade-panel" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="close" onClick={onClose} aria-label="Close">✕</button>
      <h2>{upgrade.title}</h2>
      {upgrade.max
        ? <div className="levels"><span className="next">Level {upgrade.level} · MAX</span></div>
        : <div className="levels"><span>Level {upgrade.level}</span><b>➜</b><span className="next">Level {upgrade.level + 1}</span></div>}
      <p>{upgrade.perk}</p>
      {!upgrade.max && <button type="button" className="buy" onClick={onBuy}>💵 ${fmt(upgrade.cost)}</button>}
      {upgrade.error && <div className="error">{upgrade.error}</div>}
    </div>
  );
}

// A message that shows for a few seconds (pet collected, caught, frame full...).
function Toast({ toast }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!toast) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 2600);
    return () => clearTimeout(t);
  }, [toast?.at]);
  if (!toast || !show) return null;
  return <div className="hud-toast" key={toast.at} style={{ color: toast.color }}>{toast.text}</div>;
}

const open = (patch) => uiStore.set(patch);

// The card at the top right: your picture, your name and the speaker (Boxity's master volume).
function ProfileCard({ profile, vip }) {
  if (!profile) return null;
  return (
    <div className="profile-card">
      <img src={profile.pfp} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      <b>{vip && <em className="vip-tag">VIP</em>}{profile.name}</b>
      <button type="button" className="mute" onClick={() => bloxity.setMuted(!profile.muted)} aria-label={profile.muted ? 'Unmute' : 'Mute'}>
        {profile.muted ? '🔇' : '🔈'}
      </button>
    </div>
  );
}

// The guide's message at the bottom of the screen: what to do next (the tutorial's step, a click /
// tap hint, a key, or a progress bar while lifting).
function GuideMsg({ g }) {
  if (!g) return null;
  return (
    <div className={`guide-msg ${g.tutorial ? 'tut' : ''}`} key={g.text}>
      {g.tutorial && <span className="guide-step">{g.step + 1}/{g.of}</span>}
      {g.cursor && <span className={`guide-cursor ${g.cursor}`} aria-hidden="true">{g.cursor === 'tap' ? '👆' : <CursorIcon />}</span>}
      <span className="guide-text">
        <b>{g.key ? <>{g.text.split(g.key)[0]}<kbd>{g.key}</kbd>{g.text.split(g.key).slice(1).join(g.key)}</> : g.text}</b>
        {g.sub && <small>{g.sub}</small>}
        {g.progress != null && <i className="guide-bar"><i style={{ width: `${Math.round(g.progress * 100)}%` }} /></i>}
      </span>
    </div>
  );
}

// The game's name at the top middle, and under it the tutorial's step and what to do.
function GameTitle({ g }) {
  const tut = g?.tutorial ? g : null;
  const text = tut?.key ? <>{tut.text.split(tut.key)[0]}<kbd>{tut.key}</kbd>{tut.text.split(tut.key).slice(1).join(tut.key)}</> : tut?.text;
  return (
    <div className="game-title">
      <h1>{GAME_NAME}!</h1>
      {tut && <p key={tut.text}><b>TUTORIAL {tut.step + 1}/{tut.of}</b> {text}</p>}
    </div>
  );
}

function CursorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="34" height="34"><path d="M5 2 L5 19 L9.5 14.8 L12.6 21.5 L15.4 20.2 L12.3 13.6 L18.5 13.6 Z" fill="#fff" stroke="#16131f" strokeWidth="1.8" strokeLinejoin="round" /></svg>
  );
}

export default function Hud({ onSlowMode, onBuyUpgrade, onCloseUpgrade, onTakeHold, onPlace, act }) {
  const ui = useUi();
  if (ui.phase !== 'playing') return null;
  const stats = ui.stats || {};
  // the boxes and PCs you have, waiting to go in your frame (an empty slot when there are none)
  const bag = ui.bag || [];
  const hotbar = bag.slice(0, 9).map((b, i) => ({ key: i + 1, icon: b.icon, label: b.look ? '' : `${b.kg}KG`, pet: b }));
  while (hotbar.length < 1) hotbar.push({ key: hotbar.length + 1, icon: '', label: '' });
  if (bag.length > 9) hotbar.push({ key: 10, icon: `+${bag.length - 9}`, label: 'more', more: true });
  // a window over the middle of the screen: the HUD round the edges steps out of its way
  const modal = !!(ui.popup || ui.offline || ui.playtime || ui.crateWin || ui.spin || ui.gotPhones || ui.upgrade);
  return (
    <div className={`hud ${modal ? 'pop-open' : ''} ${ui.panel ? 'panel-open' : ''}`}>
      <Fx3dDefs />
      <GameTitle g={ui.guide} />
      <HudLeft ui={ui} onSlowMode={onSlowMode} />
      <HudStats ui={ui} />

      <div className="hud-bottom">
        {!ui.guide?.tutorial && <GuideMsg g={ui.guide} />}
        {ui.prompt && (
          <button type="button" className={`take-btn ${ui.prompt.heavy ? 'heavy' : ''}`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); onTakeHold(true); }}
            onPointerUp={() => onTakeHold(false)} onPointerCancel={() => onTakeHold(false)} onContextMenu={(e) => e.preventDefault()}>
            <span className="take-ring" style={{ '--fill': ui.prompt.fill || 0 }}><kbd>{ui.prompt.key}</kbd></span>
            <span className="take-text"><b>{ui.prompt.verb}</b> {ui.prompt.title}{ui.prompt.need > 0 && <small>⚡ {fmt(ui.prompt.need)} Speed needed</small>}</span>
          </button>
        )}
        <div className="hotbar">
          {(ui.econ?.gear || []).filter((id) => GEAR_BY_ID[id]?.tool).map((id) => (
            <button type="button" key={id} className={`slot tool ${ui.econ?.tool === id ? 'selected' : ''}`} title={`${GEAR_BY_ID[id].title}: tap to hold, then click or press F`} onClick={() => act('equipTool', id)}>
              <Look3D look={{ gear: id }} />
              {ui.treadCool?.[id] > 0.6 && <small className="cool">{Math.ceil(ui.treadCool[id])}s</small>}
            </button>
          ))}
          {hotbar.map((s) => (
            <button type="button" key={s.key} className={`slot ${s.pet ? 'pet' : ''} ${s.pet?.titan ? 'titan' : ''} ${s.pet && ui.heldUid === s.pet.uid ? 'selected' : ''}`} title={s.pet ? `${s.pet.name} [${s.pet.kg}KG] · ${s.pet.rarity}` : ''}
              onClick={s.pet ? () => onPlace(s.pet.uid) : s.more ? () => open({ panel: 'phones' }) : undefined}>
              <sup>{s.key}</sup>{s.pet?.look ? <Look3D look={s.pet.look} /> : s.pet ? <img src={petIcon(s.pet.name)} alt="" /> : <i>{s.icon}</i>}{s.label && <small>{s.label}</small>}{s.pet?.titan && <em className="titan-tag">TITAN</em>}
            </button>
          ))}
        </div>
      </div>

      {ui.objective && !ui.guide && <div className="hunt-objective">{ui.objective}</div>}
      {ui.chased && <div className={`danger-edge ${ui.chased ? 'hot' : ''}`} />}
      {ui.smashed && Date.now() - ui.smashed < 1500 && <div className="smash-flash" key={ui.smashed} />}
      {ui.chased && <div className="chased">⚠ THE GUARDIAN IS CHASING YOU! ⚠</div>}
      {ui.guardSay && <div className={`guard-say ${ui.guardSay.robot ? 'robot' : ''} ${ui.guardSay.text === ui.guardSay.text.toUpperCase() ? 'loud' : ''}`} key={ui.guardSay.at} style={{ '--life': `${ui.guardSay.life}s` }}><i>🗣️</i><b>{ui.guardSay.text}</b></div>}
      {ui.dayClock?.stop && <div className="day-clock stop">{ui.dayClock.toNight ? '🌙 Night is coming!' : '☀️ Day is coming!'} Back to the Starting Place…</div>}
      {ui.dayClock?.secs != null && <div className={`day-clock ${ui.dayClock.toNight ? 'night' : 'day'}`}><span>{ui.dayClock.toNight ? '🌙' : '☀️'}</span><b>{ui.dayClock.secs}</b></div>}
      <HudRight ui={ui} />
      <NightTimer t={ui.dayLeft} />
      {ui.panel === 'eggs' && <GrowingEggs ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.panel === 'phones' && <ActiveList ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.popup === 'speedshop' && <SpeedShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'event' && <EventPopup ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.spin && <SpinReel spin={ui.spin} onClose={() => open({ spin: null })} />}
      {ui.gotPhones && <GotPhones got={ui.gotPhones} onClose={() => open({ gotPhones: null })} />}
      <Toast toast={ui.toast} />
      <ProfileCard profile={ui.profile} vip={!!ui.econ?.passes?.vip} />
      <ZoneToast zone={ui.zone} />
      {ui.popup === 'shop' && <Shop3 ui={ui} act={act} onClose={() => open({ popup: null, shopSection: null })} />}
      {ui.popup === 'troll' && <TrollShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'freeegg' && <FreeEgg ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'trade' && <Trade ui={ui} onClose={() => open({ popup: null })} />}
      {ui.popup === 'achievements' && <Achievements ui={ui} onClose={() => open({ popup: null })} />}
      <AchievementPop pop={ui.achPop} />
      {ui.showFps && ui.netStatus && <div className="fps-box">{ui.netStatus.fps} FPS · {ui.netStatus.ping ? `${ui.netStatus.ping} ms` : 'offline'}</div>}
      {ui.popup === 'trails' && <TrailsShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'sell' && <SellStall ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'phoneshop' && <PhoneShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'freechest' && <FreeChest ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'wheel' && <LuckyWheel ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.crateWin && <CrateWin win={ui.crateWin} onClose={() => open({ crateWin: null })} />}
      {ui.popup === 'index' && <Index3 ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'hammer' && <GearShop kind="hammer" ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'aura' && <GearShop kind="aura" ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.offline && <OfflineCash offline={ui.offline} act={act} />}
      <UpgradePanel upgrade={ui.upgrade} onBuy={onBuyUpgrade} onClose={onCloseUpgrade} />
    </div>
  );
}
