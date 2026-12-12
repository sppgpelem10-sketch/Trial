export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { topik } = req.body;
  if (!topik) return res.status(400).json({ error: 'Topik kosong' });

  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  async function panggilGroq(rolePrompt, userContent, modelName) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          { role: 'system', content: rolePrompt },
          { role: 'user', content: userContent }
        ],
        temperature: 0.4
      })
    });
    const data = await r.json();
    if (data.error) throw new Error('Groq: ' + data.error.message);
    return data.choices[0].message.content;
  }

  async function panggilGemini(promptText) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.3 }
      })
    });
    const data = await r.json();
    if (data.error) throw new Error('Gemini: ' + data.error.message);
    return data.candidates[0].content.parts[0].text;
  }

  try {
    // Tahap 1: Analis Awal
    const tahap1 = await panggilGroq(
      'Kamu adalah analis strategis yang tajam dan terstruktur. Bedah topik ini secara objektif.',
      topik,
      'llama-3.3-70b-versatile'
    );

    // Tahap 2: Kritikus Skeptis
    const tahap2 = await panggilGroq(
      'Kamu adalah kritikus logika. Cari kelemahan, bias, atau celah yang terlewat dari analisis berikut.',
      `Topik: ${topik}\n\nAnalisis Awal:\n${tahap1}`,
      'llama-3.1-8b-instant'
    );

    // Tahap 3: Kesimpulan Akhir (Gemini)
    const tahap3 = await panggilGemini(
      `Gabungkan analisis awal dan kritik berikut menjadi kesimpulan paling akurat dan langkah konkret.\n\nTOPIK:\n${topik}\n\nANALISIS AWAL:\n${tahap1}\n\nKRITIK:\n${tahap2}`
    );

    return res.status(200).json({ tahap1, tahap2, tahap3 });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
