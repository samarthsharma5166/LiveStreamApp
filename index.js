import express from "express";
import http from "http";
import path from "path";
import { spawn } from "child_process";
import { Server as SocketIo } from "socket.io";
import multer from 'multer';
import fs from "fs";
import { CronJob } from 'cron';


const app = express();
const server = http.createServer(app);
const io = new SocketIo(server);

app.use(express.static(path.resolve("./public")));
app.use(express.json());

let ffmpegProcess = null;

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "./uploads");
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    },
});

const upload = multer({ storage });

function dateToCronExpression(date) {
    const d = new Date(date);

    const seconds = d.getSeconds();
    const minutes = d.getMinutes();
    const hours = d.getHours();
    const dayOfMonth = d.getDate();
    const month = d.getMonth() + 1; // JS months are 0-based
    const dayOfWeek = "*"; // run on specific date, so ignore day of week

    return `${seconds} ${minutes} ${hours} ${dayOfMonth} ${month} ${dayOfWeek}`;
}


const createCronJob = (filePath, scheduleDate, streamKey)=>{
    const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;

    const ffmpegArgs = [
        "-re", // stream in real-time
        "-i", filePath,
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-maxrate", "3000k",
        "-bufsize", "6000k",
        "-pix_fmt", "yuv420p",
        "-g", "50",
        "-c:a", "aac",
        "-b:a", "128k",
        "-ar", "44100",
        "-f", "flv",
        rtmpUrl,
    ];

    // ffmpegProcess = spawn("ffmpeg", ffmpegArgs);

    // ffmpegProcess.stdout.on("data", (data) =>
    //     console.log("FFmpeg output:", data.toString())
    // );
    // ffmpegProcess.stderr.on("data", (data) =>
    //     console.error("FFmpeg error:", data.toString())
    // );
    // ffmpegProcess.on("exit", (code) => {
    //     console.log("FFmpeg exited with code:", code);
    //     ffmpegProcess = null;
    // });

    const scheduleCronDate = dateToCronExpression(scheduleDate);
    const job = new CronJob({
        cronTime: scheduleCronDate,
        onTick: () => {
            ffmpegProcess = spawn("ffmpeg", ffmpegArgs);
            ffmpegProcess.stdout.on("data", (data) =>
                console.log("FFmpeg output:", data.toString())
            );
            ffmpegProcess.stderr.on("data", (data) =>
                console.error("FFmpeg error:", data.toString())
            );
            ffmpegProcess.on("exit", (code) => {
                console.log("FFmpeg exited with code:", code);
                ffmpegProcess = null;
            });
        },
        start: true,
        timeZone: "Asia/Kolkata",
    });

    return job;

}

app.post("/start-stream",upload.single("video"), (req, res) => {
    // Prevent multiple instances

    const {scheduleDate, streamKey} = req.body;

    if(!scheduleDate){
        return res.status(400).send("Schedule date is required");
    }

    if(!req.file){
        return res.status(400).send("Video file is required");
    }

    const fileName = req.file.filename;
    const filePath = path.join("./uploads", fileName);


    if (ffmpegProcess) {
        return res.status(400).send("Stream already running");
    }

    if(!filePath){
        return res.status(400).send("path not found");
    }

    // now schedule the stream

    const stremCron = createCronJob(filePath, scheduleDate, streamKey);

    // Change this to your actual file path
    // const videoPath = "./uploads/test.mp4";

    // if (!fs.existsSync(videoPath)) {
    //     return res.status(404).send("Video file not found");
    // }

    stremCron.start();

    res.send("Streaming started to YouTube!");
});

// Optional: Stop streaming manually
app.post("/stop-stream", (req, res) => {
    if (!ffmpegProcess) return res.send("No stream running");
    ffmpegProcess.kill("SIGINT");
    ffmpegProcess = null;
    res.send("Stream stopped");
});

server.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});
