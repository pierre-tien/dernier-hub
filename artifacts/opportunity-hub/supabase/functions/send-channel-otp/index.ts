import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { channel, target } = await req.json();
    if (
      (channel !== 'email' && channel !== 'whatsapp') ||
      typeof target !== 'string' ||
      target.trim().length < 5
    ) {
      return new Response(JSON.stringify({ error: 'Invalid request' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const encoded = new TextEncoder().encode(code);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const codeHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Supersede previous unconsumed codes for this target.
    await serviceClient
      .from('channel_verification_codes')
      .update({ consumed_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('channel', channel)
      .ilike('target', target)
      .is('consumed_at', null);

    const { error: insertError } = await serviceClient
      .from('channel_verification_codes')
      .insert({
        user_id: user.id,
        channel,
        target: target.trim(),
        code_hash: codeHash,
      });
    if (insertError) throw insertError;

    if (channel === 'email') {
      const resendKey = Deno.env.get('RESEND_API_KEY');
      if (resendKey) {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'OPPORTUNITY HUB <onboarding@resend.dev>',
            to: [target.trim()],
            subject: 'Votre code de vérification OPPORTUNITY HUB',
            html: `<p>Votre code de vérification est : <strong>${code}</strong></p><p>Ce code expire dans 10 minutes.</p>`,
          }),
        });
        if (!resp.ok) {
          return new Response(
            JSON.stringify({ error: 'Email delivery temporarily unavailable' }),
            {
              status: 502,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
      } else {
        // Aucun fournisseur e-mail configuré : le code est enregistré mais
        // l'envoi réel nécessite la clé du fournisseur (RESEND_API_KEY).
        return new Response(
          JSON.stringify({
            error: 'Email provider not configured',
            hint: 'RESEND_API_KEY missing',
          }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else {
      // WhatsApp : l'envoi réel nécessite une intégration (ex. WhatsApp Cloud API).
      // Le code est enregistré et prêt à être transmis dès la connexion du canal.
      return new Response(
        JSON.stringify({
          error: 'WhatsApp provider not configured',
          hint: 'WHATSAPP_TOKEN missing',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('send-channel-otp error', err);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
