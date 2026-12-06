
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  const API_KEY = process.env.GEMINI_API_KEY;
  const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (!API_KEY) {
    return res.status(500).json({
      success: false,
      error: "GEMINI_API_KEY missing in Vercel Environment Variables"
    });
  }

  try {
    const {
      business = "",
      idea = "",
      platform = "Facebook",
      tone = "Creative",
      language = "English",
      type = "marketing"
    } = req.body || {};

    if (!business.trim() && !idea.trim()) {
      return res.status(400).json({
        success: false,
        error: "Business name or idea is required"
      });
    }

    const prompt = `
You are Service Buddy, an expert AI marketing assistant.

Create 5 unique marketing suggestions.

Business: ${business}
Idea: ${idea}
Platform: ${platform}
Tone: ${tone}
Language: ${language}
Type: ${type}

Return JSON only:
{
  "suggestions": [
    {
      "title": "Suggestion title",
      "prompt": "Detailed AI marketing prompt",
      "description": "Short description"
    }
  ]
}

Make suggestions creative, practical and ready to use.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.8,
            topP: 0.95,
            maxOutputTokens: 3000,
            responseMimeType: "application/json"
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", result);

      return res.status(502).json({
        success: false,
        error: result.error?.message || "Gemini request failed"
      });
    }

    const text = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!text) {
      return res.status(502).json({
        success: false,
        error: "Gemini returned an empty response"
      });
    }

    const parsed = JSON.parse(text);

    return res.status(200).json({
      success: true,
      provider: "Google Gemini",
      model: MODEL,
      suggestions: parsed.suggestions || []
    });

  } catch (error) {
    console.error("AI Suggestion Error:", error);

    return res.status(500).json({
      success: false,
      error: "Failed to generate suggestions"
    });
  }
}
