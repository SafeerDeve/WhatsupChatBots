const fs = require('fs');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

console.log("🚀 Starting WhatsApp bot...");

const client = new Client({
    authStrategy: new LocalAuth({
        dataPath: './session_data' // stores session safely
    }),
    puppeteer: {
        headless: true,
        executablePath: process.env.CHROME_PATH || undefined, // auto detect Chrome
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ]
    }
});

// 🗓 Event list
const events = [
    { id: 1, name: "Midnight Mixer – Dubai", date: "Feb 3", location: "Dubai Lounge", price: "AED 199", dressCode: "Smart Casual", ageRestriction: false },
    { id: 2, name: "Sunset Yacht Party – Abu Dhabi", date: "Feb 10", location: "Marina Harbour", price: "AED 299", dressCode: "Chic & Elegant", ageRestriction: true },
    { id: 3, name: "Elite Singles Dinner – Dubai", date: "Feb 16", location: "Downtown Hotel", price: "AED 249", dressCode: "Formal", ageRestriction: false },
    { id: 4, name: "Wine & Conversations – Doha", date: "Mar 5", location: "Pearl Marina", price: "AED 279", dressCode: "Elegant", ageRestriction: true },
    { id: 5, name: "Starlit Rooftop Gala – Dubai", date: "Mar 12", location: "Skyline Tower", price: "AED 349", dressCode: "Black Tie", ageRestriction: true },
    { id: 6, name: "Beach Bonfire Night – Abu Dhabi", date: "Mar 20", location: "Corniche Beach", price: "AED 199", dressCode: "Beach Casual", ageRestriction: false }
];

const userState = {};

// 📱 Generate QR Code
client.on('qr', qr => {
    console.log('📱 Scan this QR code to connect WhatsApp:');
    qrcode.generate(qr, { small: true });
});

// ✅ Bot ready
client.on('ready', () => {
    console.log('✅ WhatsApp Bot is ready and session is active!');
});

// ⚠️ Authentication failure handler
client.on('auth_failure', (msg) => {
    console.error('⚠️ Authentication failure:', msg);
    console.log('🧹 Clearing session and restarting...');
    try {
        fs.rmSync('./session_data', { recursive: true, force: true });
    } catch {}
    setTimeout(() => process.exit(1), 2000);
});

// ❌ Disconnection handler
client.on('disconnected', (reason) => {
    console.log('❌ Client disconnected:', reason);
    console.log('🔁 Restarting in 10 seconds...');
    setTimeout(() => process.exit(1), 10000);
});

// 💬 Message Handler
client.on('message', async (message) => {
    const user = message.from;
    const msg = message.body.trim().toLowerCase();
    if (!userState[user]) userState[user] = { step: 'greeting' };
    const state = userState[user];

    switch (state.step) {
        case 'greeting':
            message.reply("👋 Hi there! Welcome to *Date in Desert*.\n\nReady to book your spot?\n1️⃣ Yes\n2️⃣ Tell me more");
            state.step = 'main_menu';
            break;

        case 'main_menu':
            if (msg.includes('1') || msg.includes('yes')) {
                message.reply("Great! Please enter your *full name*:");
                state.step = 'get_name';
            } else {
                message.reply("We host premium singles events across Dubai, Abu Dhabi & Doha.\n\nType *yes* to begin booking!");
            }
            break;

        case 'get_name':
            state.name = message.body;
            message.reply("Got it! Now please enter your *phone number*:");
            state.step = 'get_phone';
            break;

        case 'get_phone':
            state.phone = message.body;
            message.reply("Thanks! Please type your *email* for confirmation:");
            state.step = 'get_email';
            break;

        case 'get_email':
            state.email = message.body;
            message.reply("Almost done! Please select your *gender*:\n1️⃣ Male\n2️⃣ Female");
            state.step = 'get_gender';
            break;

               case 'get_gender':
            state.gender = (msg.includes('1') || msg.includes('male')) ? 'Male' : 'Female';
            message.reply("Please confirm your *age*:\n1️⃣ I am 21+\n2️⃣ I am below 21");
            state.step = 'verify_age';
            break;

        case 'verify_age':
            if (msg.includes('2')) {
                message.reply("⚠️ Sorry! Our events are only for guests aged 21+.");
                state.step = 'greeting';
            } else if (msg.includes('1') || msg.includes('21')) {
                state.ageVerified = true;
                let eventList = "*Upcoming Events:*\n";
                events.forEach(e => eventList += `\n${e.id}. ${e.name} (${e.date})`);
                eventList += "\n\nReply with the *event number* to see details.";
                message.reply("✅ Great! You're eligible to join our events.\n\n" + eventList);
                state.step = 'show_events';
            } else {
                message.reply("Please reply with 1️⃣ or 2️⃣ to confirm your age.");
            }
            break;

        case 'show_events':
            const selectedEvent = events.find(e => e.id.toString() === msg);
            if (!selectedEvent) return message.reply("⚠️ Please reply with a valid event number.");
            state.selectedEvent = selectedEvent;
            sendEventDetails(message, selectedEvent);
            state.step = 'event_options';
            break;

        case 'event_options':
            if (msg.includes('1')) {
                message.reply("✅ Booking request received! Our team will contact you soon 💬");
                state.step = 'greeting';
            } else if (msg.includes('2')) {
                let newList = "*Upcoming Events:*\n";
                events.forEach(e => newList += `\n${e.id}. ${e.name} (${e.date})`);
                newList += "\n\nReply with the *event number* to see details.";
                message.reply(newList);
                state.step = 'show_events';
            } else if (msg.includes('3')) {
                message.reply("💬 Our team will be in touch soon to answer your questions!");
                state.step = 'greeting';
            } else {
                message.reply("Please reply with 1️⃣, 2️⃣, or 3️⃣.");
            }
            break;

    }
});

function sendEventDetails(message, event) {
    const details = `🎉 *${event.name}*\n📍 ${event.location}\n📅 ${event.date}\n💰 ${event.price}\n👗 ${event.dressCode}${
        event.ageRestriction ? "\n🔞 21+ Only Event" : ""
    }\n\nWould you like to book this event?\n1️⃣ Yes\n2️⃣ Show another\n3️⃣ Ask a question`;
    message.reply(details);
}

// 🟢 Initialize Client
client.initialize().catch(err => {
    console.error("🚨 Initialization error:", err);
    setTimeout(() => process.exit(1), 5000);
});
