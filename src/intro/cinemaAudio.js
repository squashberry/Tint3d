// Match-intro sounds: samples from the shared library.
import { library } from '../audio/library.js';

export function createCinemaAudio() {
  return {
    lightsOn() { library.play('intro.lights'); },
    whoosh() { library.play('intro.whoosh'); },
    teamSting(base) { library.play(base < 215 ? 'intro.sting.a' : 'intro.sting.b'); },
    ready() { library.play('intro.ready'); },
    collision() { library.play('intro.collision'); },
    tick(n) { library.play('intro.tick', { rate: 1 + n * 0.12 }); },
    go() { library.play('intro.go'); }
  };
}
