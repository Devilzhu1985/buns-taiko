'use strict'
// Each score has its own recurring two-bar hook, verse, lift, response, break and turnaround.
// One character per eighth. : delays the previous stroke by a sixteenth. X and Y require
// two hands (red+blue and red+yellow), D/W open on a successful red/blue flick.
// The order after each kit is the subdivision priority when arranging for fewer fingers.
const pieces={
 // Classic library
 'classic-matsuri':['procession','04263517',1.06,
  'D.w.d.dw X.d.q.ww', 'd.w.d..w d.dwq.w.', 'd.ddw.dq w.w.dwdw',
  'Y..wd.dw W..dq.ww', 'q..wd.w. d.w..q..', 'd.wdw.dd'],
 'classic-candy':['felt','03462715',1.12,
  'd..qX.dw w.d.Y.q.', 'd.q..wd. w..dq.d.', 'd.qwd.wq W.d.q.dw',
  'Y.w..dqw d.q.X.w.', 'q.d..w.. d..wq..w', 'D.qww.dq'],
 'classic-neon':['club','04265371',1.11,
  'd.w:X..d q..wY.wd', 'd.w..d.w ..wdd.q.', 'd.wd..wq D.w.d.ww',
  'Y..dw.w. W.d.q.dw', 'd..w..q. d..wq..d', 'w.dqX.wd'],
 'classic-forest':['felt','05423671',1.02,
  'd.q.w.d. Y..w..dq', 'd..wq..d ..q.d.w.', 'D.w.q.dw w..dX.q.',
  'q.wdY..w W.d.q..w', 'd..q..w. q...d..w', 'd.qwd.wq'],
 'classic-odaiko':['storm','04163257',1.06,
  'D.ddX.ww dwd.D..d', 'd.d.w..w d.wd..dw', 'd.ddw.wd W.ddq.wd',
  'X.wdD.w. d.d.Y.dq', 'D...w.dw w..d..q.', 'ddwwd.X.'],
 // Short recordings, including different arrangements of the five classics
 matsuri:['procession','04261357',.97,
  'd.qwX..d W..dY.qw', 'd..wq.w. d.w.d.qw', 'D.wdd.qw w.qwX.d.',
  'Y.d.w.dq d.w.X.ww', 'd.q..w.. q..d..w.', 'w.qwd.dw'],
 candy:['felt','03465271',1.06,
  'q.d:Y..w d.wqX.d.', 'd.q.w..q d..wq.d.', 'W..dq.dw q.wdd..q',
  'D.q.w.dq Y..dw.qw', 'q..d..w. w.q.d...', 'd.wq..wq'],
 neon:['club','04256317',1.03,
  'Y.w..dwq d.d:X..w', 'd.wd..q. w..dq.w.', 'd.q.X.dw W..dw.dw',
  'D.wd..wq w.q.Y..w', 'd..w..q. ..d.w..q', 'q.dwX.dw'],
 forest:['felt','03462571',.98,
  'D..wq.dw w.q.Y..d', 'd..qw.d. w..dq..w', 'q.w.d.qw X..wd.w.',
  'W.d.X..q Y..dw.q.', 'q..w..d. d...q..w', 'w.d.q.wd'],
 odaiko:['storm','04261537',.97,
  'D.wdX.d. wdd.W.dw', 'd.dww..d D..wd.dw', 'w.ddX.dw dwdwd.qw',
  'Y.ddw.wd D.w.X.dq', 'd.w..dq. W...d..w', 'dwdwddX.'],
 // Pocket accents leave space for the answering vocal.
 sidestep:['club','03542617',1.04,
  'd..X..wq Y.w:d..w', 'd..w..dq ..wdw.d.', 'd.wqX..w D.dw..wq',
  'd..wY.dw W..dq.w.', 'w..d..q. d..ww..q', 'd.wdX.qw'],
 // Short phrases over the rap; the bell comes back on the answer.
 bell:['stage','04265317',.93,
  'D.w:d..q d..wY.w.', 'd.w..dq. d..wd..q', 'd.d:w.dq w.dwX..q',
  'X..d..wq W.d.q..w', 'd...w..q q..w..d.', 'd.wdd.q.'],
 // Let the zither ring, and put the drum and muted hand slap under it.
 river:['river','04623571',.88,
  'D..wq..d w.q.Y..w', 'd..q..w. q...d..w', 'd.w.q.dw W..dX.q.',
  'X..w..dq d.q.w..d', 'q...d... ..w.q...', 'd.wdq.w.'],
 rooftop:['club','04263157',1.03,
  'X.dw..dw d.qwY.w.', 'd.w.d.ww q..dw.q.', 'd.wdX.ww D.w.d.qw',
  'W.d.w.dq X..dY.wd', 'd.q.w... w..d..q.', 'dwdqX.dw'],
 // Mouth percussion: clipped kick, breathy consonant, then the reply.
 popbox:['mouth','03542617',1.12,
  'd.wX..dw d..wY.qd', 'd.w..w.d w..dw.q.', 'd.dwX.wq w.dwd.ww',
  'D.wwd.qw W..dX.wd', 'd..w..dw ..w.q..d', 'dwwdX.qw'],
 // Leave the upbeat at the end of the sax line.
 ticket:['club','04265317',1.0,
  'd.w:d.qw Y..dX.w.', 'd.w..dq. q..dw.d.', 'W.d.q.dw w.dwX..q',
  'D.w.d..q w..dY.wq', 'd..q..w. w..d..q.', 'q.wdX.dw'],
 relay:['stage','04263517',1.0,
  'D.w.d.dw d.w.X.dq', 'd.w..d.w d..wq.d.', 'd.wdX..w W.d.q.dw',
  'Y.wdd.w. d.dwX.qw', 'd...q.w. d..w..q.', 'd.wdX.dw']
}
// Roll entries are [bar, eighth offset, duration in eighths, first difficulty].
const rolls={
 'classic-matsuri':[8,16,24,32,40,48,56,64,72].map(i=>[i,4,3,0]),
 ...Object.fromEntries(['candy','neon','forest','odaiko'].map(k=>['classic-'+k,[16,36,60].map(i=>[i,4,2,0])])),
 candy:[[10,0,5,2],[26,0,5,2]],neon:[[16,0,5,2],[36,0,5,2]],forest:[[8,0,5,2],[26,0,5,2]],
 odaiko:[[16,0,5,2]],sidestep:[[16,0,5,2]],bell:[[16,0,5,2],[28,0,5,2]]
}
module.exports={pieces,rolls}
