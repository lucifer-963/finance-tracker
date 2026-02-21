const OpenAI = require('openai');

// const MODEL_NAME = process.env.OPENROUTER_MODEL ||"arcee-ai/trinity-large-preview:free";
const MODEL_NAME = process.env.OPENROUTER_MODEL ||"gpt-3.5-turbo";


const openai = new OpenAI({
  baseURL: 'https://api.openai.com/v1',
  apiKey: process.env.OPENROUTER_API_KEY || '',
  defaultHeaders: {
    'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
    'X-Title': process.env.APP_NAME || 'Finance App',
  },
});

function isConfigured() {
  const key = process.env.OPENROUTER_API_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}

async function suggestExpenseCategory(description) {
  if (!isConfigured()) return null;
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL_NAME,
      messages: [
        {
          role: 'system',
          content:
            'You suggest a single expense category name for a transaction. Reply with only the category name, nothing else. Examples: Groceries, Transport, Dining, Utilities, Shopping, Healthcare, Entertainment.',
        },
        {
          role: 'user',
          content: `Transaction description: "${description}". Suggest one short category name.`,
        },
      ],
      max_tokens: 32,
    });

    const choice = completion.choices && completion.choices[0];
    const text = choice?.message?.content?.trim();
    if (!text) {
      console.error('OpenRouter suggest category: empty response', {
        id: completion.id,
        usage: completion.usage,
      });
      return null;
    }
    return text;
  } catch (err) {
    console.error('OpenRouter suggest category error:', {
      message: err.message,
      status: err.status,
      code: err.code,
      response: err.response?.data,
    });
    return null;
  }
}

async function getFinancialTips(incomeTotal, expenseTotal, savings, topCategories) {
  if (!isConfigured()) return null;
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL_NAME,
      messages: [
        {
          role: 'system',
          content:
            "You are a friendly financial advisor. Give 2-3 short, actionable tips based on the user's financial summary. Be concise (1-2 sentences per tip).",
        },
        {
          role: 'user',
          content: `Income: ${incomeTotal}, Expenses: ${expenseTotal}, Savings: ${savings}. Top expense categories: ${topCategories}.`,
        },
      ],
      max_tokens: 256,
    });

    const choice = completion.choices && completion.choices[0];
    const text = choice?.message?.content?.trim();
    if (!text) {
      console.error('OpenRouter financial tips: empty response', {
        id: completion.id,
        usage: completion.usage,
      });
      return null;
    }
    console.log('Financial tips response:', text);
    return text;
  } catch (err) {
    console.error('OpenRouter financial tips error:', {
      message: err.message,
      status: err.status,
      code: err.code,
      response: err.response?.data,
    });
    return null;
  }
}

module.exports = { suggestExpenseCategory, getFinancialTips, isConfigured };