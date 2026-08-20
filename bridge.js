const express = require('express');
const cors = require('cors');
const path = require('path');
const { AccessToken } = require('livekit-server-sdk');
const { WebSocketServer } = require('ws');
const { Room, RoomEvent } = require('@livekit/rtc-node');

const LIVEKIT_URL = '';
const API_KEY = '';
const API_SECRET = '';
const ROOM_NAME = '';

let onlineModeActive = false;

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.get('/status', (req, res) => {
	res.json({ online: onlineModeActive });
});

app.post('/command', (req, res) => {
	const data = req.body;
	console.log('Команда от мобильного приложения:', data);
	if (godotSocket) {
		godotSocket.send(JSON.stringify(data));
	}
	res.json({ ok: true });
});


app.get('/token', async (req, res) => {
	const identity = req.query.identity || ('viewer-' + Date.now());
	const at = new AccessToken(API_KEY, API_SECRET, { identity });
	at.addGrant({ roomJoin: true, room: ROOM_NAME, canPublish: false, canSubscribe: true, canPublishData: true });
	const token = await at.toJwt();
	res.json({ token, url: LIVEKIT_URL });
});

app.listen(3000, () => console.log('Token server: http://localhost:3000'));

const godotWss = new WebSocketServer({ port: 8765 });
let godotSocket = null;

godotWss.on('connection', (ws) => {
	console.log('Godot подключился к мостику');
	godotSocket = ws;
	onlineModeActive = true;

	ws.on('close', () => {
		godotSocket = null;
		onlineModeActive = false;
	});
});

async function connectBot() {
	const at = new AccessToken(API_KEY, API_SECRET, { identity: 'pet-bot' });
	at.addGrant({ roomJoin: true, room: ROOM_NAME, canPublish: false, canSubscribe: false, canPublishData: true });
	const token = await at.toJwt();

	const room = new Room();

	room.on(RoomEvent.DataReceived, (payload, participant) => {
		const text = Buffer.from(payload).toString('utf-8');
		console.log('Команда от друга:', text);
		if (godotSocket) {
			godotSocket.send(text);
		}
	});

	await room.connect(LIVEKIT_URL, token);
	console.log('Бот подключён к комнате LiveKit');
}

connectBot().catch((err) => {
	console.error('Ошибка подключения бота:', err.message);
});