'use strict';

module.exports = {
  name: '3B fener · tutuş, ışık merkezi ve sarkaç',
  async run(t) {
    const page = await t.page();
    await page.evaluate(() => {
      const check = (ok, text) => { if (!ok) throw Error(text); };
      const { M4, LAMP_GLASS, lanternGrip, lanternFrame } = D3;
      const mount = (held, busy = false) => lanternGrip({}, held, busy, 0, 0);
      check(mount(null) === 'right' && mount('cattleman') === 'left', 'Boş el seçilmeli');
      check(mount('repeater') === 'belt' && mount(null,true) === 'belt', 'İki el doluyken kemere geçmeli');
      for (const lit of [true,false]) {
        const mesh = D3.buildEquipment('lantern',lit);
        let glow = 0;
        for (let i=0; i<mesh.count; i++) if (mesh.u8[i*32+27] === D3.MAT.EMIT) glow++;
        check(mesh.count > 0 && !!glow === lit, 'Sadece yanık fenerin camı parlamalı');
      }
      function trace(fps) {
        const motion = {}, samples = [];
        for (let i=0; i<=4*fps; i++) {
          const time = i/fps;
          const hand = [Math.min(time,1)*42,15,0];
          const frame = lanternFrame(motion,'right',hand,0,1,time,1);
          const glass = M4.xform(frame,LAMP_GLASS);
          check(Math.abs(frame[12]-hand[0]) < .0001 && frame[13] === 15, 'Tutamaç avuçtan kopmamalı');
          check(Math.abs(Math.hypot(glass[0]-hand[0],glass[1]-15,glass[2])-3.8) < .0001, 'Askı boyu sabit kalmalı');
          if (i % (fps/6) === 0) samples.push(glass[0]-hand[0]);
          if (i === fps) {
            const paused = lanternFrame(motion,'right',hand,0,1,time,1);
            check(paused.every((v,k) => v === frame[k]), 'Duraklatma sarkacı ilerletmemeli');
          }
        }
        check(samples[1] < -.4 && samples[7] > .4, 'Fener kalkışta geride kalmalı ve duruşta öne geçmeli');
        check(Math.abs(samples[24]) < .01, 'Duruşta salınım sönmeli');
        const reset = lanternFrame(motion,'right',[900,15,0],0,1,4.01,1);
        check(reset[5] === 1, 'Işınlanma feneri savurmamalı');
        return samples;
      }
      const reference = trace(120);
      for (const fps of [30,60]) check(trace(fps).every((v,i) => Math.abs(v-reference[i]) < .12), 'Kare hızına bağlı salınım');
    });
  }
};
