import express from "express";
import bodyParser from "body-parser";
import fetch from "node-fetch";
import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(bodyParser.json());

// Telegram Bot
const bot = new TelegramBot(process.env.TG_BOT_TOKEN, { polling: true });

// User state for collecting details
const userState = {};

// Function to create Coinbase Charge
async function createCharge(name, email) {
  const res = await fetch("https://api.commerce.coinbase.com/charges", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CC-Api-Key": process.env.COINBASE_API_KEY,
      "X-CC-Version": "2018-03-22"
    },
    body: JSON.stringify({
      name: "ICO Token Purchase",
      description: `Payment by ${name} (${email})`,
      pricing_type: "fixed_price",
      local_price: {
        amount: 5,
        currency: "USD"
      },
      metadata: {
        customer_name: name,
        customer_email: email
      }
    })
  });

  const data = await res.json();
  return data.data.hosted_url; // Coinbase hosted link
}

// Bot start
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  userState[chatId] = { step: "name" };
  bot.sendMessage(chatId, "👋 Welcome to the ICO Bot! Please enter your *Full Name*:", { parse_mode: "Markdown" });
});

// Handle messages step by step
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (!userState[chatId]) return; // Ignore if no session

  const state = userState[chatId];

  if (state.step === "name" && text !== "/start") {
    state.name = text;
    state.step = "email";
    bot.sendMessage(chatId, "📧 Please enter your *Email Address*:", { parse_mode: "Markdown" });
  }

  else if (state.step === "email") {
    state.email = text;
    state.step = "phone";
    bot.sendMessage(chatId, "📞 Please enter your *Phone Number*:", { parse_mode: "Markdown" });
  }

  else if (state.step === "phone") {
    state.phone = text;
    state.step = "payment";

    // Generate Coinbase link
    const paymentUrl = await createCharge(state.name, state.email);

    bot.sendMessage(chatId, `✅ Thank you, ${state.name}!\n\nHere are your details:\n\n👤 Name: ${state.name}\n📧 Email: ${state.email}\n📞 Phone: ${state.phone}\n\n💰 Please complete your payment here:\n${paymentUrl}`);
  }
});

// Webhook for Coinbase (optional - payment confirmation)
app.post("/webhook", (req, res) => {
  console.log("Webhook received:", req.body.event);
  res.sendStatus(200);
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
