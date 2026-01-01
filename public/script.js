const userVideo = document.getElementById('userVideo');
const startButton = document.getElementById('startButton');

const state = { media: null }
const socket = io();


const options = [
    '-i',
    '-',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-tune', 'zerolatency',
    '-r', `${25}`,
    '-g', `${25 * 2}`,
    '-keyint_min', 25,
    '-crf', '25',
    '-pix_fmt', 'yuv420p',
    '-sc_threshold', '0',
    '-profile:v', 'main',
    '-level', '3.1',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ar', 128000 / 4,
    '-f', 'flv',
    `rtmp://a.rtmp.youtube.com/live2/dcfx-m7v2-j248-3185-9207`,
];


const ffmpeg = spawn('ffmpeg', options);




startButton.addEventListener('click',() =>{
    const mediaRecorder = new MediaRecorder(state.media,{
        audioBitsPerSecond:128000,
        videoBitsPerSecond:2500000,
        framerate:25
    });

    mediaRecorder.ondataavailable = ev => {
        console.log('Binary stream avaliable',ev.data)
        socket.emit('binarystream',ev.data)
    }

    mediaRecorder.start(25);
})


window.addEventListener('load',async e=>{
    const media = await navigator.mediaDevices.getUserMedia({video:true,audio:true});
    state.media = media
    userVideo.srcObject = media;
})