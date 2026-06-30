const RESEND_API_URL = 'https://api.resend.com/emails';
const FALLBACK_FROM = 'Portfolio <onboarding@resend.dev>';

function json(res, status, body) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
}

function clean(value, limit = 1000) {
    return String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return json(res, 405, { error: 'Method not allowed' });
    }

    const apiKey = process.env.RESEND_API_KEY;
    const to = process.env.CONTACT_TO_EMAIL || 'ribamarcmuniz@gmail.com';
    const from = process.env.CONTACT_FROM_EMAIL || FALLBACK_FROM;

    if (!apiKey) {
        return json(res, 503, { error: 'Contact service not configured' });
    }

    let body = req.body || {};
    if (typeof body === 'string') {
        try {
            body = JSON.parse(body || '{}');
        } catch {
            return json(res, 400, { error: 'Invalid JSON' });
        }
    }
    const name = clean(body.name, 120);
    const email = clean(body.email, 180);
    const subject = clean(body.subject, 160);
    const message = String(body.message || '').trim().slice(0, 5000);

    if (!name || !email || !subject || !message || !email.includes('@')) {
        return json(res, 400, { error: 'Invalid contact data' });
    }

    const text = [
        `Nome: ${name}`,
        `E-mail: ${email}`,
        `Assunto: ${subject}`,
        '',
        message
    ].join('\n');

    const response = await fetch(RESEND_API_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from,
            to,
            reply_to: email,
            subject: `Portfólio: ${subject}`,
            text,
        }),
    });

    if (!response.ok) {
        return json(res, 502, { error: 'E-mail provider failed' });
    }

    return json(res, 200, { ok: true });
};
