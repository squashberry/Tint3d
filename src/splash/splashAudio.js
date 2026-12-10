// Splash sounds: samples from the shared library (CC0). Plays only when the player has sound on.
import { library } from '../audio/library.js';

export function createSplashAudio({ isOn } = {}) {
  if (isOn) library.configure({ isOn });
  if (library.isOn()) library.warm();
  return {
    unlock() { library.context(); library.warm(); },
    get enabled() { return library.isOn(); },
    step() { library.play('step'); },
    cloth() { library.play('jump', { gain: 0.6 }); },
    activate() { library.play('splash.activate'); },
    fuse() { library.play('splash.fuse'); },
    throwWhoosh() { library.play('splash.throw'); },
    flight() { library.play('splash.flight'); },
    impact() { library.play('splash.impact'); },
    wobble() { library.play('splash.wobble'); },
    drip() { library.play('splash.drip'); },
    glitch() { library.play('splash.glitch'); },
    logo() { library.play('splash.logo'); },
    bounce() { library.play('splash.bounce'); }
  };
}
