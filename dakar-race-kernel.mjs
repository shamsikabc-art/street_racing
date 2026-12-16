// Canonical v62 SHA-256: 190a15ef8153bde4b1981917562f6737ff649d27217a0494fd8b5b17079f3b3e

export const STEP_MS = 1000 / 60;
export function createSoloReplay({loc, player, opponent, stats, auto=false, nitro=false, speedMultiplier=1, tuning={}}) {
 if(loc?.isDakar&&(!tuning||!['engine','turbo','transmission','weight','tires'].every(key=>Number.isSafeInteger(tuning[key])&&tuning[key]>=0&&tuning[key]<=5)))throw new TypeError('Dakar tuning snapshot required');
 const raceTarget=Number(loc?.distance) || 402;
 if(!loc||!stats||!player||!opponent||![stats.power,stats.weight,stats.grip,stats.nitroDur,
   loc.aiPower,loc.aiWeight||1300,raceTarget,speedMultiplier].every(Number.isFinite)||
   stats.power<=0||stats.weight<=0||stats.nitroDur<0||raceTarget<402||raceTarget>1600||
   ![5,6].includes(stats.maxGears)||speedMultiplier<.3||speedMultiplier>3||
   loc.isArena)throw new TypeError('Invalid server race configuration');
 const Math=Object.create(globalThis.Math,{random:{value:()=>0.5}});
 const nil=()=>{};
 const document={getElementById:()=>({style:{},removeAttribute:nil,setAttribute:nil})};
 const playTone=nil,playSfx=nil,triggerShiftEffect=nil,setTimeout=nil;
 const updateEngineSound=nil,recordGhostSampleIfNeeded=nil,updateRaceHUDRevs=nil,
       renderRaceCanvas=nil,playNoiseBurst=nil,sampleGhostAtTime=nil;
 const requestAnimationFrame=nil;
 const getRaceSpeedMultForLoc=()=>speedMultiplier;
 let raceAnimId,tick=0,held=false,finished=null;
 const raceState={
  active:true,phase:'countdown',countdownTimer:3,lastCountdownInt:3,goBannerTimer:0,
  loc:{...loc},pCar:{...player},aiCar:{...opponent},pStats:{...stats},
  shiftZone:getShiftZone(stats.power),isDakar:!!loc.isDakar,
  distance:raceTarget,duneRoughness:Number(loc.duneRoughness)||1,
  pAirOffsetY:0,pAirVelY:0,pPitchAngle:0,aiAirOffsetY:0,aiAirVelY:0,aiPitchAngle:0,
  isAutoGear:!!auto,gasPressed:false,gear:1,maxGears:stats.maxGears,rpm:1100,
  displayRpm:1100,maxRpm:8000,pSpeed:0,pDist:0,aiSpeed:0,aiDist:0,
  nitroLeft:stats.nitroDur,nitroActive:false,nitroUsed:!nitro,
  elapsed:0,wheelAngle:0,lastTime:0,particles:[],activeGhost:null
 };
 function finishRace(isWin, finalTime) {
  raceState.active=false;
  const complete=raceState.pDist>=raceState.distance;
  finished=Object.freeze({isWin,complete,finalTime:complete?finalTime:null,tick});
 }
 function step(commands=[]) {
  if(finished)return finished;
  if(tick>=60*150)throw RangeError('Race replay time limit');
  if(commands.length>4)throw RangeError('Too many commands in one step');
  for(const action of commands){
   if(action==='gas'||action==='release')held=action==='gas';
   else if(action==='shift')shiftUp();
   else if(action==='nitro')activateNitro();
   else throw TypeError('Unexpected command');
  }
  raceState.gasPressed=held;
  raceLoop(++tick*STEP_MS);
  // Particles never feed into local physics; cap dead presentation-only data.
  raceState.particles.length=0;
  return finished;
 }
 function pose(){
  const {pDist,aiDist,pSpeed,aiSpeed,gear,rpm,phase,isAutoGear,elapsed,
    countdownTimer,pAirOffsetY,aiAirOffsetY,pPitchAngle,aiPitchAngle,nitroActive,nitroUsed}=raceState;
  return {pDist,aiDist,pSpeed,aiSpeed,gear,rpm,phase,isAutoGear,elapsed,
    countdownTimer,pAirOffsetY,aiAirOffsetY,pPitchAngle,aiPitchAngle,nitroActive,nitroUsed};
 }
 return Object.freeze({step,pose});
function getShiftZone(power) {
  const baseWidth = 0.14, maxExtra = 0.13, per100Hp = 0.022, maxRatio = 0.90;
  const extraWidth = Math.min(maxExtra, Math.max(0, (power - 150) / 100) * per100Hp);
  const width = +(baseWidth + extraWidth).toFixed(3);
  return { minRatio: +(maxRatio - width).toFixed(3), maxRatio, width };
}

function getDakarSandTerrainHeight(worldMeters, roughness = 1.0) {
  // Плавный профиль песчаных барханов и пологих волн без резкой гребёнки
  const r = Math.max(0.25, (Number(roughness) || 1.0) * 0.62);
  const bigDune    = Math.sin(worldMeters * 0.048) * 11.5;
  const medWave    = Math.sin(worldMeters * 0.115 + 1.1) * 4.4;
  const gentleRoll = Math.sin(worldMeters * 0.24 + 2.1) * 1.2;
  return (bigDune + medWave + gentleRoll) * r;
}

function getDakarSandTerrainSlope(worldMeters, roughness = 1.0) {
  const eps = 1.4;
  const h1 = getDakarSandTerrainHeight(worldMeters - eps, roughness);
  const h2 = getDakarSandTerrainHeight(worldMeters + eps, roughness);
  return ((h2 - h1) / (2 * eps)) * 0.72;
}

function shiftUp(fromAuto = false) {
  if (!raceState || !raceState.active || raceState.phase !== 'racing') return;
  if (raceState.gear >= raceState.maxGears) return;
  const ratio = raceState.rpm / raceState.maxRpm;
  const hint = document.getElementById('shiftHint');
  const { minRatio, maxRatio } = raceState.shiftZone;

  if (fromAuto || (ratio >= minRatio && ratio <= maxRatio)) {
    raceState.pSpeed += 3.8;
    hint.textContent = fromAuto ? '⚙️ АКПП: ИДЕАЛЬНОЕ ПЕРЕКЛЮЧЕНИЕ!' : '🔥 ИДЕАЛЬНО! +УСКОРЕНИЕ';
    hint.style.color = '#32d74b';
    playSfx('shiftGood');
    triggerShiftEffect(true, fromAuto ? '⚙️ АКПП +BOOST' : '🔥 ИДЕАЛЬНО! +BOOST');
  } else {
    const lbl = ratio < minRatio ? '⚠️ РАНО!' : '⚠️ ПЕРЕКРУТ!';
    raceState.pSpeed = Math.max(0, raceState.pSpeed - 1.4);
    hint.textContent = lbl; hint.style.color = '#ff3b30';
    playSfx('shiftBad');
    triggerShiftEffect(false, lbl);
  }
  raceState.gear++;
  raceState.rpm = Math.max(2500, raceState.rpm * (raceState.gear >= raceState.maxGears ? 0.60 : 0.64));
  if (raceState.gear >= raceState.maxGears) {
    setTimeout(() => {
      if (raceState && raceState.active && raceState.phase === 'racing' && raceState.gear >= raceState.maxGears) {
        const h = document.getElementById('shiftHint');
        if (h) { h.textContent = '🏁 МАКС. ПЕРЕДАЧА — ДЕРЖИ ГАЗ ДО ФИНИША!'; h.style.color = '#32d74b'; }
      }
    }, 650);
  }
}

function activateNitro() {
  if (!raceState || !raceState.active || raceState.phase !== 'racing' || raceState.nitroUsed) return;
  raceState.nitroUsed = true; raceState.nitroActive = true;
  const nitroControl = document.getElementById('btnNitro');
  nitroControl.disabled = true;
  nitroControl.setAttribute('data-hud-nitro-active', '');
  document.getElementById('shiftHint').textContent = '🚀 НИТРО!';
  document.getElementById('shiftHint').style.color = '#00e5ff';
  playSfx('nitro');
}

function raceLoop(now) {
  if (!raceState || !raceState.active) return;
  const dt = Math.min(0.05, (now - raceState.lastTime) / 1000);
  raceState.lastTime = now;
  const rs = raceState;

  // 1. Обратный отсчёт 3..2..1 перед стартом (обороты ограничены до 6200 RPM — не доходят до красной зоны!)
  if (rs.phase === 'countdown') {
    rs.countdownTimer -= dt;
    const curInt = Math.max(1, Math.ceil(rs.countdownTimer));
    if (curInt < rs.lastCountdownInt && rs.countdownTimer > 0) {
      rs.lastCountdownInt = curInt;
      playTone(440, 0.16, 'sine', 0.14);
    }

    // Ограничитель оборотов на старте: максимум 6200 RPM (77.5% шкалы, до красной отметки 90% не доходит)
    const launchRpmCap = Math.min(6200, Math.round(rs.maxRpm * 0.78));
  if (rs.gasPressed) {
      rs.rpm = Math.min(launchRpmCap, rs.rpm + 3000 * dt);
    } else {
      rs.rpm = Math.max(1100, rs.rpm - 2400 * dt);
    }
    if (rs.rpm > launchRpmCap) rs.rpm = launchRpmCap;
    rs.displayRpm += (rs.rpm - rs.displayRpm) * Math.min(1, dt * 16);
    if (rs.displayRpm > launchRpmCap) rs.displayRpm = launchRpmCap;

    updateEngineSound(rs.displayRpm, rs.maxRpm, rs.gasPressed, false, rs.pStats.power);
    recordGhostSampleIfNeeded(rs, false);
  if (rs.activeGhost) {
    const gState = sampleGhostAtTime(rs.activeGhost, rs.elapsed);
    rs.ghostDist = Number(gState.d) || 0;
    rs.ghostSpeedKmh = Number(gState.v) || 0;
    rs.ghostNitro = Boolean(gState.n);
  }
  updateRaceHUDRevs(rs);

    if (rs.countdownTimer <= 0) {
      rs.phase = 'racing';
      rs.goBannerTimer = 0.65;
      playTone(660, 0.42, 'triangle', 0.20);
      const hint = document.getElementById('shiftHint');
      hint.textContent = '🟢 СТАРТ! ЖМИ ГАЗ!';
      hint.style.color = '#32d74b';
    }
    renderRaceCanvas();
    raceAnimId = requestAnimationFrame(raceLoop);
    return;
  }

  // 2. Активный заезд!
  if (rs.goBannerTimer > 0) rs.goBannerTimer -= dt;
  rs.elapsed += dt;

  if (rs.nitroActive) {
    rs.nitroLeft -= dt;
    if (rs.nitroLeft <= 0) {
      rs.nitroActive = false;
      document.getElementById('btnNitro').removeAttribute('data-hud-nitro-active');
      const hint = document.getElementById('shiftHint');
      hint.textContent = 'БАЛЛОН N2O ПУСТ'; hint.style.color = '#9ca3af';
    }
  }

  // Сбалансированная кривая набора оборотов и скорости (5 или 6 передач)
  const ptw = (rs.pStats.power / rs.pStats.weight) * 100;
  const gearRatios5 = [0, 3.05, 2.15, 1.58, 1.20, 0.94];
  const gearRatios6 = [0, 3.20, 2.30, 1.75, 1.38, 1.12, 0.90];
  const isLastGear = rs.gear >= rs.maxGears;
  const gRatio = (rs.maxGears === 5 ? gearRatios5 : gearRatios6)[rs.gear] || 1.0;
  const powerTopBonus = 1 + Math.max(0, (rs.pStats.power - 150) / 1400);
  const gearStepSpan = rs.maxGears === 5 ? 18.8 : 15.8;
  // На последней передаче максимальная скорость имеет большой запас, чтобы передача тянулась до финиша без упирания в потолок и отсечку
  const maxGearSpeed = (isLastGear ? (rs.gear + 2.8) : rs.gear) * gearStepSpan * powerTopBonus;
  const raceSpeedMult = getRaceSpeedMultForLoc(rs.loc, rs.isDakar);
  const effMaxGearSpeed = maxGearSpeed * raceSpeedMult;

  if (rs.gasPressed) {
    if (isLastGear) {
      // Длинная финальная передача: обороты плавно растут вместе со скоростью и дистанцией до финиша (без отсечки)
      const distProgress = Math.min(1, Math.max(0, rs.pDist / (rs.distance || 402)));
      const speedProgress = Math.min(1, Math.max(0, rs.pSpeed / Math.max(1, maxGearSpeed)));
      const stretchProgress = Math.max(distProgress * 0.85, speedProgress * 0.90);
      const targetLastRpm = rs.maxRpm * (0.60 + 0.30 * stretchProgress);
      const stretchRate = (1500 + ptw * 48) * gRatio * 0.22 * dt;
      if (rs.rpm < targetLastRpm) {
        rs.rpm = Math.min(targetLastRpm, rs.rpm + stretchRate);
      } else {
        rs.rpm += (targetLastRpm - rs.rpm) * Math.min(1, dt * 3.0);
      }
    } else {
      const torqueCurve = 1.0 - 0.28 * Math.pow(rs.rpm / rs.maxRpm, 2);
      rs.rpm += (1700 + ptw * 58) * gRatio * torqueCurve * dt * 0.44;
    }
  } else {
    rs.rpm -= 2300 * dt;
  }
  const rpmCap = isLastGear ? rs.maxRpm * 0.91 : rs.maxRpm;
  rs.rpm = Math.max(1000, Math.min(rpmCap, rs.rpm));
  rs.displayRpm += (rs.rpm - rs.displayRpm) * Math.min(1, dt * 18);

  // Автоматическая коробка передач (АКПП)
  if (rs.isAutoGear && rs.gasPressed && rs.gear < rs.maxGears) {
    const autoTarget = rs.shiftZone.minRatio + rs.shiftZone.width * 0.35;
    if ((rs.rpm / rs.maxRpm) >= autoTarget) {
      shiftUp(true);
    }
  }

  const redlinePenalty = (!isLastGear && rs.rpm > rs.maxRpm * 0.95) ? 0.45 : 1.0;
  let wheelspinFactor = 1.0;
  if (rs.gasPressed && rs.gear <= 2 && rs.pSpeed < 22) {
    const slipThreshold = 15 + rs.pStats.grip * 0.45;
    if (ptw > slipThreshold) wheelspinFactor = Math.max(0.65, 1 - (ptw - slipThreshold) * 0.007);
  }

  const raceTargetDist = rs.distance || 402;
  // Реалистичная физика Ралли Дакар: сцепление с песком, сопротивление дюн, инерция и работа подвески
  let dakarGripMult = 1.0;
  let dakarSandDrag = 0;
  let dakarTopSpeedCap = Infinity;
  let dakarSlopeAccel = 0;
  if (rs.isDakar) {
    const pCarLabel = ((rs.pCar && rs.pCar.id) || '') + ' ' + ((rs.pCar && rs.pCar.name) || '');
    const isDakarTruck = /kamaz|kamaz-master|rally.?truck|dakar.?truck|auc_kamaz/i.test(pCarLabel);
    const isOffroadCar = !!(rs.pCar && (rs.pCar.isSuv || isDakarTruck || /evo|urus|g63|niva|raptor|ram|patrol|lc200|defender|wrangler|buggy|raid|dakar/i.test(pCarLabel)));
    const gripNorm = Math.max(0.35, Math.min(1.35, (rs.pStats.grip || 60) / 80));
    const ptwRaw = ((rs.pStats.power || 150) / Math.max(700, rs.pStats.weight || 1300)) * 100;
    const isAirborne = (rs.pAirOffsetY || 0) < -1.2;

    // КАМАЗ-мастер получает отдельную настройку раллийного грузовика:
    // высокий момент и тяга на песке, но ограниченная максимальная скорость тяжёлой машины.
    const isKAMAZMaster = rs.pCar.id === 'auc_kamaz_master';
    dakarGripMult = isAirborne ? (isKAMAZMaster ? 0.56 : 0.42) : ((isDakarTruck ? (isKAMAZMaster ? 4.70 : 1.30) : (isOffroadCar ? 1.12 : 0.94)) * (0.88 + 0.18 * gripNorm));

    const slopeNow = getDakarSandTerrainSlope(rs.pDist, rs.duneRoughness);
    const baseSandDrag = isAirborne ? 0.10 : ((isDakarTruck ? 0.42 : (isOffroadCar ? 0.62 : 1.02)) * (1.08 - 0.12 * gripNorm));
    dakarSlopeAccel = isAirborne ? -0.65 : (-slopeNow * (isDakarTruck ? 2.35 : 2.6));
    dakarSandDrag = Math.max(0.12, baseSandDrag + Math.max(-0.45, slopeNow * 1.45));

    // На песке раллийный грузовик выигрывает тягой и устойчивостью, но не бесконечной скоростью.
    const roughFactor = Math.max(0.75, Math.min(1.35, rs.duneRoughness || 1.0));
    const baseCapMs = isDakarTruck
      ? 35.5 + Math.min(6, ptwRaw * 0.18)
      : (isOffroadCar ? 43.5 : 34.0) + Math.min(10, ptwRaw * 0.30);
    const tune = tuning;
    const mechanicalTune = ['engine','turbo','transmission','weight','tires']
      .reduce((sum,part)=>sum+Math.max(0,Math.min(5,Number(tune[part]) || 0)),0)/25;
    dakarTopSpeedCap = (baseCapMs / (0.90 + 0.10 * roughFactor)) * (isDakarTruck ? 1.025 : (isOffroadCar ? 1.02 : 0.92))
      + (isKAMAZMaster ? 30 : 0) + 5.5 * mechanicalTune * mechanicalTune;
  }

  if (rs.gasPressed) {
    const dakarAccelScale = rs.isDakar ? 0.94 : 1.0;
    const accel = ((ptw * 0.35 * (0.76 + rs.pStats.grip / 250) * dakarGripMult * wheelspinFactor * (rs.nitroActive ? 1.32 : 1.0) * redlinePenalty * dakarAccelScale) / (0.66 + rs.gear * 0.17)) + dakarSlopeAccel;
    // Минимальная положительная тяга под газом не даёт машине застрять на подъёме из-за численной модели песка.
    const netAccel = rs.isDakar ? Math.max(0.55, accel - dakarSandDrag) : accel;
    rs.pSpeed = Math.max(0, rs.pSpeed + (netAccel * raceSpeedMult) * dt);
  } else {
    const pCoastLabel = ((rs.pCar && rs.pCar.id) || '') + ' ' + ((rs.pCar && rs.pCar.name) || '');
    const pIsDakarTruckCoasting = rs.isDakar && /kamaz|kamaz-master|rally.?truck|dakar.?truck|auc_kamaz/i.test(pCoastLabel);
    const coastDecel = rs.isDakar
      ? ((pIsDakarTruckCoasting ? 3.35 : 5.2) + Math.max(0, getDakarSandTerrainSlope(rs.pDist, rs.duneRoughness)) * (pIsDakarTruckCoasting ? 2.6 : 4.0))
      : 6.5;
    rs.pSpeed = Math.max(0, rs.pSpeed - coastDecel * dt);
  }

  if (rs.pSpeed > effMaxGearSpeed) rs.pSpeed = effMaxGearSpeed;
  if (rs.isDakar && rs.pSpeed > dakarTopSpeedCap) {
    rs.pSpeed += (dakarTopSpeedCap - rs.pSpeed) * Math.min(1, dt * 5.5);
  }

  const prevPDist = rs.pDist, prevAiDist = rs.aiDist;
  rs.pDist += rs.pSpeed * dt;
  const pWheelR = (rs.pCar && rs.pCar.wheelRadius) ? rs.pCar.wheelRadius : 15;
  const spinBoost = (wheelspinFactor < 0.95) ? (1.35 / Math.max(0.65, wheelspinFactor)) : 1.0;
  rs.wheelAngle += ((rs.pSpeed * dt * 35) / pWheelR) * spinBoost;

  const aiPtw = (rs.loc.aiPower / Math.max(700, rs.loc.aiWeight || 1300)) * 100;
  const aiSlopeNow = rs.isDakar ? getDakarSandTerrainSlope(rs.aiDist, rs.duneRoughness) : 0;
  const aiCarLabel = ((rs.aiCar && rs.aiCar.id) || '') + ' ' + ((rs.aiCar && rs.aiCar.name) || '');
  const aiIsDakarTruck = /kamaz|kamaz-master|rally.?truck|dakar.?truck|auc_kamaz/i.test(aiCarLabel);
  const aiOffroadCar = !!(rs.aiCar && (rs.aiCar.isSuv || aiIsDakarTruck || /evo|urus|g63|niva|raptor|ram|patrol|lc200|defender|wrangler|buggy|raid|dakar/i.test(aiCarLabel)));
  const aiGrip = Math.max(0.35, Math.min(1.35, Number(rs.aiCar && rs.aiCar.grip) || 70));
  const aiGripNorm = Math.max(0.35, Math.min(1.35, aiGrip / 80));
  const aiAirborne = rs.isDakar && (rs.aiAirOffsetY || 0) < -1.2;
  const aiDakarGrip = rs.isDakar ? (aiAirborne ? 0.42 : ((aiIsDakarTruck ? 1.30 : (aiOffroadCar ? 1.12 : 0.94)) * (0.88 + 0.18 * aiGripNorm))) : 1;
  const aiSandDragBase = rs.isDakar ? (aiAirborne ? 0.10 : ((aiIsDakarTruck ? 0.42 : (aiOffroadCar ? 0.62 : 1.02)) * (1.08 - 0.12 * aiGripNorm))) : 0;
  const aiSandDrag = rs.isDakar ? Math.max(0.12, aiSandDragBase + Math.max(-0.45, aiSlopeNow * 1.45)) : 0;
  const aiSlopeAccel = rs.isDakar ? (aiAirborne ? -0.65 : (-aiSlopeNow * (aiIsDakarTruck ? 2.35 : 2.6))) : 0;
  const aiRoughFactor = Math.max(0.75, Math.min(1.35, rs.duneRoughness || 1.0));
  const aiBaseCapMs = aiIsDakarTruck
    ? 35.5 + Math.min(6, aiPtw * 0.18)
    : (aiOffroadCar ? 43.5 : 34.0) + Math.min(10, aiPtw * 0.30);
  const aiDakarCap = rs.isDakar
    ? (aiBaseCapMs / (0.90 + 0.10 * aiRoughFactor)) * (aiIsDakarTruck ? 1.025 : (aiOffroadCar ? 1.02 : 0.92))
    : (48 + rs.loc.aiPower / 9.5);
  // ИИ тоже проходит виртуальные передачи: на высокой скорости разгон плавно снижается,
  // поэтому соперник не получает постоянное ускорение без нагрузки трансмиссии.
  const aiSpeedRatio = rs.isDakar ? Math.min(1, rs.aiSpeed / Math.max(1, aiDakarCap)) : 0;
  const aiTransmissionLoad = rs.isDakar ? (0.86 + aiSpeedRatio * 0.72) : 1;
  const aiAccelRate = rs.isDakar
    ? ((aiPtw * 0.35 * (0.76 + aiGrip / 250) * aiDakarGrip * (aiAirborne ? 0.94 : 1.0)) / aiTransmissionLoad) + aiSlopeAccel
    : (aiPtw * 0.31);
  // Соперник использует те же правила песка, подъёмов, прыжков и ограничения скорости, что и игрок.
  // Он продолжает держать газ, но песок и рельеф действительно могут замедлять его.
  const aiNetAccel = rs.isDakar ? Math.max(0.55, aiAccelRate - aiSandDrag) : aiAccelRate;
  rs.aiSpeed = Math.max(0, rs.aiSpeed + (aiNetAccel * raceSpeedMult) * dt);
  if (!rs.isDakar && rs.aiSpeed < 7) rs.aiSpeed = 7;
  if (rs.isDakar && rs.aiSpeed > aiDakarCap) {
    rs.aiSpeed += (aiDakarCap - rs.aiSpeed) * Math.min(1, dt * 5.5);
  } else if (!rs.isDakar) {
    rs.aiSpeed = Math.min(aiDakarCap * raceSpeedMult, rs.aiSpeed);
  }
  rs.aiDist += rs.aiSpeed * dt;

  // Реалистичная подвеска и мягкий отрыв на гребнях дюн для Дакара
  if (rs.isDakar) {
    const pSlopePrev = getDakarSandTerrainSlope(prevPDist, rs.duneRoughness);
    const pSlopeCurr = getDakarSandTerrainSlope(rs.pDist, rs.duneRoughness);
    const isOffroadJump = !!(rs.pCar && (rs.pCar.isSuv || /evo|urus|g63|niva|raptor|ram|patrol|lc200|defender|wrangler|buggy|raid|dakar/i.test(rs.pCar.id + ' ' + rs.pCar.name)));
    // Crest detection uses distance, not slope change per frame.
    // The existing spring/landing integration still handles the actual flight.
    const deltaD = rs.pDist - prevPDist;
    const crestCurve = deltaD > 0.01 ? (pSlopeCurr-pSlopePrev)/deltaD : 0;
    const crossedCrest = pSlopePrev < -0.28 && pSlopeCurr >= -0.28 && crestCurve > 0.034;
    if (crossedCrest && rs.pAirOffsetY === 0 && rs.pAirVelY === 0 && rs.pSpeed > 22
        && rs.pDist - (rs.pDakarLastLiftAt ?? -100) > 46) {
      const launch = 38 + (rs.pSpeed-22)*0.45 + Math.min(7,crestCurve*60) + (isOffroadJump ? 2 : 0);
      rs.pAirVelY = -Math.min(54,launch);
      rs.pDakarLastLiftAt = rs.pDist;
    }
    if (rs.pAirOffsetY < 0 || rs.pAirVelY < 0) {
      rs.pAirOffsetY += rs.pAirVelY * dt;
      rs.pAirVelY += 245 * dt;
      if (rs.pAirOffsetY >= 0) {
        const impactStrength = Math.min(1, Math.abs(rs.pAirVelY || 0) / 55);
        rs.pAirOffsetY = 0;
        rs.pAirVelY = 0;
        // Мягкое гашение скорости при жёстком приземлении в песок
        if (!isOffroadJump && impactStrength > 0.35) {
          rs.pSpeed *= (1 - 0.08 * impactStrength);
        }
        const dustCount = 3 + Math.round(impactStrength * 5);
        for (let k = 0; k < dustCount; k++) {
          rs.particles.push({
            x: 115 + Math.random() * 65,
            y: 204,
            vx: -(22 + Math.random() * 38),
            vy: -(12 + Math.random() * 24),
            size: 3.5 + Math.random() * 3.5,
            color: Math.random() > 0.4 ? '#fbbf24' : '#d97706',
            life: 0.32, maxLife: 0.32
          });
        }
      }
    }
    const targetPitch = ((rs.pAirOffsetY || 0) < -1)
      ? Math.max(-0.18, Math.min(0.20, (rs.pAirVelY || 0) * 0.0028))
      : Math.atan(pSlopeCurr * 0.24);
    rs.pPitchAngle += (targetPitch - rs.pPitchAngle) * Math.min(1, dt * 8.5);

    const aiSlopePrev = getDakarSandTerrainSlope(prevAiDist, rs.duneRoughness);
    const aiSlopeCurr = getDakarSandTerrainSlope(rs.aiDist, rs.duneRoughness);
    if (aiSlopePrev < -0.16 && aiSlopeCurr > aiSlopePrev + 0.12 && rs.aiAirOffsetY >= -0.5 && rs.aiSpeed > 20) {
      const aiJumpMult = aiOffroadCar ? 1.55 : 0.95;
      rs.aiAirVelY = -Math.min(56, rs.aiSpeed * Math.abs(aiSlopePrev) * aiJumpMult);
    }
    if (rs.aiAirOffsetY < 0 || rs.aiAirVelY < 0) {
      rs.aiAirOffsetY += rs.aiAirVelY * dt;
      rs.aiAirVelY += 245 * dt;
      if (rs.aiAirOffsetY >= 0) {
        const aiImpactStrength = Math.min(1, Math.abs(rs.aiAirVelY || 0) / 55);
        rs.aiAirOffsetY = 0;
        rs.aiAirVelY = 0;
        if (!aiOffroadCar && aiImpactStrength > 0.35) {
          rs.aiSpeed *= (1 - 0.08 * aiImpactStrength);
        }
      }
    }
    rs.aiPitchAngle += (Math.atan(aiSlopeCurr * 0.20) - rs.aiPitchAngle) * Math.min(1, dt * 7);
  }

  updateEngineSound(rs.displayRpm, rs.maxRpm, rs.gasPressed, rs.nitroActive, rs.pStats.power);
  if (wheelspinFactor < 0.92 && Math.random() < 0.22) {
    playNoiseBurst(0.08, 2200, 'bandpass', 0.05);
  }
  updateRaceHUDRevs(rs);
  document.getElementById('gearVal').textContent = (rs.isAutoGear ? 'A' : '') + rs.gear;
  document.getElementById('speedVal').textContent = Math.round(rs.pSpeed * 3.6);
  document.getElementById('raceTimer').textContent = rs.elapsed.toFixed(2) + ' с';
  document.getElementById('distPlayer').textContent = Math.min(raceTargetDist, Math.floor(rs.pDist));
  document.getElementById('distAi').textContent = Math.min(raceTargetDist, Math.floor(rs.aiDist));
  document.getElementById('progPlayer').style.width = Math.min(100, (rs.pDist / raceTargetDist) * 100) + '%';
  document.getElementById('progAi').style.width = Math.min(100, (rs.aiDist / raceTargetDist) * 100) + '%';

  renderRaceCanvas();

  if (rs.pDist >= raceTargetDist || rs.aiDist >= raceTargetDist) {
    const pFinishTime = rs.pDist >= raceTargetDist ? (rs.elapsed - dt) + dt * ((raceTargetDist - prevPDist) / Math.max(0.001, rs.pDist - prevPDist)) : Infinity;
    const aiFinishTime = rs.ecoAiFinish ?? (rs.aiDist >= raceTargetDist ? (rs.elapsed - dt) + dt * ((raceTargetDist - prevAiDist) / Math.max(0.001, rs.aiDist - prevAiDist)) : Infinity);
    if(rs.loc.economyCup && !Number.isFinite(pFinishTime)){
      rs.ecoAiFinish=aiFinishTime;
      raceAnimId=requestAnimationFrame(raceLoop);return;
    }
    finishRace(pFinishTime <= aiFinishTime, Math.min(pFinishTime, rs.elapsed));
    return;
  }
  raceAnimId = requestAnimationFrame(raceLoop);
}
}
