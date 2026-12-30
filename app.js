/* VANTIEL — shared frontend */
(function () {
  'use strict';

  const state = {
    config: null,
    supabase: null,
    paddleReady: false,
    configPromise: null
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function notify(message, type = 'success') {
    const box = $('#toast');
    if (!box) {
      console[type === 'error' ? 'error' : 'log'](message);
      return;
    }
    box.textContent = String(message || '');
    box.className = `toast ${type}`;
    clearTimeout(window.__vantielToastTimer);
    window.__vantielToastTimer = setTimeout(() => {
      box.className = 'toast hidden';
    }, 3200);
  }

  async function loadConfig() {
    if (state.config) return state.config;
    if (state.configPromise) return state.configPromise;

    state.configPromise = (async () => {
      const response = await fetch('/api/config', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      let config = {};
      try { config = await response.json(); } catch (_) {}
      if (!response.ok) throw new Error(config.error || 'Could not load VANTIEL configuration.');

      state.config = config;
      if (!config.supabaseUrl || !config.supabaseAnonKey) {
        console.warn('VANTIEL: Supabase environment variables are missing.');
        return config;
      }
      if (!window.supabase?.createClient) {
        throw new Error('Supabase client is missing from this page.');
      }

      state.supabase = window.supabase.createClient(
        config.supabaseUrl,
        config.supabaseAnonKey,
        { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
      );
      return config;
    })();

    try {
      return await state.configPromise;
    } finally {
      state.configPromise = null;
    }
  }

  async function getSupabase() {
    await loadConfig();
    if (!state.supabase) throw new Error('VANTIEL backend is not configured yet.');
    return state.supabase;
  }

  async function getUser() {
    try {
      const supabase = await getSupabase();
      const { data, error } = await supabase.auth.getUser();
      if (error) return null;
      return data.user || null;
    } catch (_) {
      return null;
    }
  }

  async function getSession() {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session || null;
  }

  async function getProfile() {
    const user = await getUser();
    if (!user) return null;
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  }

  async function signUp({ username, email, password }) {
    const cleanUsername = String(username || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanUsername.length < 2) throw new Error('Username must be at least 2 characters.');
    if (!cleanEmail) throw new Error('Email is required.');
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters.');

    const supabase = await getSupabase();
    const redirect = `${location.origin}/account.html?verified=1`;
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { username: cleanUsername }, emailRedirectTo: redirect }
    });
    if (error) throw error;
    return data;
  }

  async function signIn(email, password) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password
    });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    location.href = 'account.html';
  }

  async function sendPasswordReset(email) {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(
      String(email || '').trim().toLowerCase(),
      { redirectTo: `${location.origin}/account.html?reset=1` }
    );
    if (error) throw error;
  }

  async function updatePassword(password) {
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters.');
    const supabase = await getSupabase();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }

  async function updateProfile(fields) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in first.');
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from('profiles')
      .update(fields)
      .eq('id', user.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function wardrobeList() {
    const user = await getUser();
    if (!user) return [];
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const items = data || [];
    return Promise.all(items.map(async (item) => {
      if (!item.image_url) return item;
      const { data: signed, error: signError } = await supabase.storage.from('wardrobe')
        .createSignedUrl(item.image_url, 60 * 60);
      if (signError) {
        console.warn('Could not create wardrobe image URL:', signError.message);
        return { ...item, image_url: null };
      }
      return { ...item, image_url: signed?.signedUrl || null };
    }));
  }

  async function addWardrobeItem(item, file) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in first.');
    const supabase = await getSupabase();
    let imageUrl = item.image_url || null;

    if (file) {
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
      if (file.size > 6 * 1024 * 1024) throw new Error('Wardrobe photos must be 6 MB or smaller.');
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('wardrobe').upload(path, file, {
        upsert: false,
        contentType: file.type || 'image/jpeg'
      });
      if (uploadError) throw uploadError;
      imageUrl = path;
    }

    const cleanName = String(item.name || '').trim().slice(0, 120);
    if (!cleanName) throw new Error('Give this wardrobe item a name.');
    const allowedCategories = ['Top', 'Bottom', 'Shoes', 'Layer', 'Accessory'];
    const requestedCategory = String(item.category || 'Top').trim();
    const category = allowedCategories.includes(requestedCategory) ? requestedCategory : 'Top';
    const { data, error } = await supabase.from('wardrobe_items').insert({
      user_id: user.id,
      name: cleanName,
      category,
      color: String(item.color || '').trim().slice(0, 60) || null,
      style: String(item.style || '').trim().slice(0, 80) || null,
      brand: String(item.brand || '').trim().slice(0, 80) || null,
      image_url: imageUrl
    }).select().single();
    if (error) {
      if (file && imageUrl) await supabase.storage.from('wardrobe').remove([imageUrl]).catch(() => {});
      throw error;
    }
    if (data?.image_url) {
      const { data: signed } = await supabase.storage.from('wardrobe').createSignedUrl(data.image_url, 60 * 60);
      data.image_url = signed?.signedUrl || null;
    }
    return data;
  }

  async function removeWardrobeItem(id) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in first.');
    const supabase = await getSupabase();
    const { data: item, error: readError } = await supabase.from('wardrobe_items')
      .select('image_url').eq('id', id).eq('user_id', user.id).maybeSingle();
    if (readError) throw readError;
    const { error } = await supabase.from('wardrobe_items').delete().eq('id', id).eq('user_id', user.id);
    if (error) throw error;
    if (item?.image_url) {
      const { error: storageError } = await supabase.storage.from('wardrobe').remove([item.image_url]);
      if (storageError) console.warn('Wardrobe image cleanup failed:', storageError.message);
    }
  }

  async function savedLooks() {
    const user = await getUser();
    if (!user) return [];
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from('saved_looks')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function saveLook(payload) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in to save looks.');
    const supabase = await getSupabase();
    const { data, error } = await supabase.from('saved_looks').insert({
      user_id: user.id,
      name: String(payload?.name || 'VANTIEL Look').slice(0, 120),
      payload: payload || {}
    }).select().single();
    if (error) throw error;
    return data;
  }

  async function removeLook(id) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in first.');
    const supabase = await getSupabase();
    const { error } = await supabase.from('saved_looks').delete().eq('id', id).eq('user_id', user.id);
    if (error) throw error;
  }

  async function cartList() {
    const user = await getUser();
    if (!user) return [];
    const supabase = await getSupabase();
    const { data, error } = await supabase.from('cart_items').select('*').eq('user_id', user.id);
    if (error) throw error;
    return data || [];
  }

  async function setCartItem(productId, quantity) {
    const user = await getUser();
    if (!user) throw new Error('Please sign in to keep your cart across devices.');
    const supabase = await getSupabase();
    const cleanId = String(productId || '').trim();
    const qty = Math.max(0, Math.floor(Number(quantity) || 0));
    if (!cleanId) throw new Error('Product ID is required.');

    if (qty <= 0) {
      const { error } = await supabase.from('cart_items').delete().eq('user_id', user.id).eq('product_id', cleanId);
      if (error) throw error;
      return;
    }

    const { error } = await supabase.from('cart_items').upsert(
      { user_id: user.id, product_id: cleanId, quantity: qty },
      { onConflict: 'user_id,product_id' }
    );
    if (error) throw error;
  }

  async function callAI({ message, history = [], mode = 'stylist', preferences = {}, imageData = null, wardrobeImages = [] }) {
    const session = await getSession();
    if (!session) throw new Error('Sign in to use VANTIEL AI.');

    const safeHistory = Array.isArray(history)
      ? history.slice(-10).map((item) => ({ role: item?.role === 'assistant' ? 'assistant' : 'user', content: String(item?.content || '').slice(0, 4000) }))
      : [];

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        message: String(message || '').slice(0, 6000),
        history: safeHistory,
        mode,
        preferences,
        imageData,
        wardrobeImages
      })
    });

    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || 'AI request failed.');
    return data;
  }

  async function setupPaddle() {
    await loadConfig();
    if (!state.config?.paddleClientToken || !window.Paddle || state.paddleReady) return false;
    if (state.config.paddleEnvironment === 'sandbox' && window.Paddle.Environment?.set) {
      window.Paddle.Environment.set('sandbox');
    }
    window.Paddle.Initialize({ token: state.config.paddleClientToken });
    state.paddleReady = true;
    return true;
  }

  async function openCheckout(plan) {
    const user = await getUser();
    if (!user) {
      location.href = 'account.html?next=plans';
      return;
    }
    await setupPaddle();
    if (!window.Paddle || !state.paddleReady) throw new Error('Paddle checkout is not configured yet.');
    const normalized = String(plan || '').toUpperCase();
    const priceId = normalized === 'PRO'
      ? state.config.paddleProPriceId
      : state.config.paddlePlusPriceId;
    if (!priceId) throw new Error('This plan is not configured yet.');
    window.Paddle.Checkout.open({
      items: [{ priceId, quantity: 1 }],
      customData: { supabase_user_id: user.id, plan: normalized === 'PRO' ? 'PRO' : 'VANTIEL+' }
    });
  }

  function makeFooter() {
    const footer = $('[data-footer]');
    if (!footer) return;
    footer.innerHTML = `
      <div class="footer-grid">
        <div class="footer-brand"><a href="index.html" class="logo">VANTIEL</a><p>Your next fit starts here. AI styling built around your vibe, wardrobe and proportions.</p></div>
        <div class="footer-column"><h4>PRODUCT</h4><a href="generator.html">Generator</a><a href="wardrobe.html">Wardrobe</a><a href="inspo.html">AI Stylist</a><a href="shop.html">Shop</a><a href="plans.html">Plans</a></div>
        <div class="footer-column"><h4>DISCOVER</h4><a href="inspo.html">Inspo</a><a href="faq.html">FAQ</a><a href="account.html">Account</a></div>
        <div class="footer-column"><h4>ACCOUNT</h4><a href="account.html">My Account</a><a href="plans.html">Subscription</a><a href="wardrobe.html">Wardrobe</a></div>
        <div class="footer-column"><h4>SOCIAL</h4><a href="account.html">Your account ↗</a></div>
        <div class="footer-column"><h4>LEGAL</h4><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="refunds.html">Refunds</a><a href="account.html">Contact / account</a></div>
      </div>
      <div class="footer-bottom"><span>© 2026 VANTIEL. All rights reserved.</span><span>BUILT FOR BETTER FITS.</span></div>`;
  }

  async function hydrateNav() {
    const user = await getUser();
    $$('.nav-links a[href="account.html"]').forEach((link) => {
      link.textContent = user ? 'Account' : 'Sign in';
    });
  }

  window.VANTIEL = {
    loadConfig, getSupabase, getUser, getSession, getProfile, signUp, signIn, signOut,
    sendPasswordReset, updatePassword, updateProfile, wardrobeList, addWardrobeItem,
    removeWardrobeItem, savedLooks, saveLook, removeLook, cartList, setCartItem,
    callAI, openCheckout, escapeHTML, notify, setupPaddle
  };
  // Temporary compatibility alias so existing inline page code keeps working during migration.
  window.ComboMODE = window.VANTIEL;
  window.escapeHTML = escapeHTML;

  document.addEventListener('DOMContentLoaded', async () => {
    makeFooter();
    try {
      await loadConfig();
      await hydrateNav();
    } catch (error) {
      console.warn('VANTIEL setup:', error.message);
    }
  });
})();
