const fs=require('fs');
const path=require('path');
const AudioLab=require('../audio-engine.js');
const directory=path.join(__dirname,'..','samples');fs.mkdirSync(directory,{recursive:true});
for(const sample of AudioLab.samples){fs.writeFileSync(path.join(directory,`${sample.id}.wav`),Buffer.from(AudioLab.wav(AudioLab.generate(sample.id))));console.log(`Generated ${sample.id}.wav (3 s, 8000 Hz, mono PCM16)`);}
fs.writeFileSync(path.join(directory,'manifest.json'),JSON.stringify({sampleRate:AudioLab.sampleRate,duration:3,channels:1,format:'PCM16',origin:'Deterministically synthesized locally; no external recordings',samples:AudioLab.samples},null,2));
