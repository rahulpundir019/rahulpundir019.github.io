import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const TYPES = [
  { id: 'article', label: 'Articles', singular: 'Article', icon: '↗' },
  { id: 'movie', label: 'Movies', singular: 'Movie', icon: '▣' },
  { id: 'web_series', label: 'Web series', singular: 'Web series', icon: '▤' },
  { id: 'blog', label: 'Blogs', singular: 'Blog', icon: '✎' },
  { id: 'music', label: 'Music', singular: 'Music', icon: '♫' },
  { id: 'video', label: 'Videos', singular: 'Video', icon: '▶' },
  { id: 'book', label: 'Books', singular: 'Book', icon: '▱' },
  { id: 'other', label: 'Other', singular: 'Other', icon: '✳' }
];
const DEMO = [
  { id: 'demo-almanack', profile_id: 'demo-user', kind: 'book', title: 'The Almanack of Naval Ravikant: A Guide to Wealth and Happiness', url: 'https://www.amazon.in/s?k=The+Almanack+of+Naval+Ravikant+Eric+Jorgenson', note: '', created_at: '2026-12-12T00:00:00Z', profile: { id: 'demo-user', handle: 'rahulpundir019', display_name: 'Rahul Pundir' } },
  { id: 'demo-elon', profile_id: 'demo-user', kind: 'book', title: 'Elon Musk', url: 'https://www.amazon.in/s?k=Elon+Musk+Walter+Isaacson', note: '', created_at: '2026-12-12T00:00:00Z', profile: { id: 'demo-user', handle: 'rahulpundir019', display_name: 'Rahul Pundir' } },
  { id: 'demo-jobs', profile_id: 'demo-user', kind: 'book', title: 'Steve Jobs', url: 'https://www.amazon.in/s?k=Steve+Jobs+Walter+Isaacson', note: '', created_at: '2026-12-12T00:00:00Z', profile: { id: 'demo-user', handle: 'rahulpundir019', display_name: 'Rahul Pundir' } },
  { id: 'demo-career', profile_id: 'demo-user', kind: 'article', title: 'How to Pick a Career', url: 'https://waitbutwhy.com/2018/04/picking-career.html', note: '', created_at: '2026-12-12T00:00:00Z', profile: { id: 'demo-user', handle: 'rahulpundir019', display_name: 'Rahul Pundir' } }
];
const CONFIG = window.WORTH_SHARING_CONFIG || {};
const configured = /^https:\/\//.test(CONFIG.supabaseUrl || '') && Boolean(CONFIG.supabaseAnonKey);
const client = configured ? createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const $ = (selector, root = document) => root.querySelector(selector);
const listEl = $('#recommendation-list');
const filterEl = $('#categories');
const authModal = $('#auth-modal');
const recommendModal = $('#recommend-modal');
const authMessage = $('#auth-message');
const recMessage = $('#rec-message');
let activeFilter = 'all';
let searchValue = '';
let allItems = [];
let currentUser = null;
let currentProfile = null;
let publicProfile = null;
let toastTimer;

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function typeInfo(id) { return TYPES.find(type => type.id === id) || TYPES.at(-1); }
function setToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}
function setBusy(element, busy, label) {
  element.disabled = busy;
  if (label) element.textContent = busy ? 'Please wait…' : label;
}
function addFilterButtons() {
  const options = [{ id: 'all', label: 'All recommendations' }, ...TYPES.map(({ id, label }) => ({ id, label }))];
  filterEl.innerHTML = options.map(item => `<button class="filter-chip" type="button" data-filter="${esc(item.id)}" aria-pressed="${item.id === activeFilter}">${esc(item.label)}</button>`).join('');
}
function updateAuthControls() {
  const authOpen = $('#auth-open');
  const add = $('#recommend-open');
  const join = $('#join-open');
  const signedIn = Boolean(currentUser && currentProfile);
  authOpen.textContent = signedIn ? 'Sign out' : 'Sign in';
  authOpen.setAttribute('aria-label', signedIn ? 'Sign out' : 'Sign in or create a profile');
  add.textContent = signedIn ? '＋ Add a recommendation' : '＋ Sign in to recommend';
  join.textContent = signedIn ? 'Share your profile' : 'Create your profile';
  if (publicProfile && signedIn && publicProfile.id === currentProfile?.id) {
    $('#discover-title').textContent = 'My recommendations';
    $('#profile-banner').hidden = false;
    $('#profile-banner').innerHTML = `<div><p class="profile-name">${esc(currentProfile.display_name)}</p><p class="profile-handle">@${esc(currentProfile.handle)}</p>${currentProfile.bio ? `<p class="profile-bio">${esc(currentProfile.bio)}</p>` : ''}</div><button class="button button-outline button-small" type="button" id="share-profile">Share my profile ↗</button>`;
  } else if (publicProfile) {
    $('#discover-title').textContent = `${publicProfile.display_name}'s recommendations`;
    $('#profile-banner').hidden = false;
    $('#profile-banner').innerHTML = `<div><p class="profile-name">${esc(publicProfile.display_name)}</p><p class="profile-handle">@${esc(publicProfile.handle)}</p>${publicProfile.bio ? `<p class="profile-bio">${esc(publicProfile.bio)}</p>` : ''}</div><button class="button button-outline button-small" type="button" id="share-profile">Share profile ↗</button>`;
  } else {
    $('#discover-title').textContent = 'All recommendations';
    $('#profile-banner').hidden = true;
    $('#profile-banner').replaceChildren();
  }
  $('#share-profile')?.addEventListener('click', () => shareUrl(`${location.origin}${location.pathname}?profile=${encodeURIComponent(currentProfile?.handle || publicProfile?.handle)}`, `@${currentProfile?.handle || publicProfile?.handle}'s recommendations`));
}
function visibleItems() {
  const profileItems = publicProfile ? allItems.filter(item => item.profile_id === publicProfile.id) : allItems;
  return profileItems.filter(item => (activeFilter === 'all' || item.kind === activeFilter) && (!searchValue || `${item.title} ${item.note || ''} ${item.profile?.display_name || ''} ${item.profile?.handle || ''}`.toLowerCase().includes(searchValue)));
}
function recommendationCard(item) {
  const type = typeInfo(item.kind);
  const profile = item.profile || { display_name: 'Community member', handle: 'member' };
  const url = safeUrl(item.url);
  const shareHref = `${location.origin}${location.pathname}?profile=${encodeURIComponent(profile.handle)}#rec-${encodeURIComponent(item.id)}`;
  return `<article class="recommendation-card" id="rec-${esc(item.id)}">
    <span class="category-label"><span class="category-symbol" aria-hidden="true">${esc(type.icon)}</span>${esc(type.singular)}</span>
    <div class="card-content"><h3 class="card-title"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)} <span aria-hidden="true">↗</span></a></h3>${item.note ? `<p class="card-note">${esc(item.note)}</p>` : ''}<p class="card-byline">Recommended by <a href="?profile=${encodeURIComponent(profile.handle)}">${esc(profile.display_name)} (@${esc(profile.handle)})</a></p></div>
    <div class="card-actions"><button class="icon-button share-rec" type="button" data-share="${esc(shareHref)}" data-title="${esc(item.title)}" aria-label="Share recommendation: ${esc(item.title)}">↗</button>${currentUser?.id === item.profile_id ? `<button class="icon-button delete-rec" type="button" data-id="${esc(item.id)}" aria-label="Delete recommendation: ${esc(item.title)}">×</button>` : ''}</div>
  </article>`;
}
function renderItems() {
  const items = visibleItems();
  listEl.setAttribute('aria-busy', 'false');
  listEl.innerHTML = items.map(recommendationCard).join('');
  $('#empty-state').hidden = items.length > 0;
  listEl.hidden = items.length === 0;
  listEl.querySelectorAll('.share-rec').forEach(button => button.addEventListener('click', () => shareUrl(button.dataset.share, button.dataset.title)));
  listEl.querySelectorAll('.delete-rec').forEach(button => button.addEventListener('click', () => deleteRecommendation(button.dataset.id)));
}
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '#';
  } catch { return '#'; }
}
async function loadAllItems() {
  listEl.setAttribute('aria-busy', 'true');
  if (!client) {
    allItems = DEMO;
    $('#preview-note').hidden = false;
    $('#preview-note').textContent = 'Preview mode: these are your current reading recommendations. Connect Supabase to enable verified accounts, public profiles, and new recommendations.';
    listEl.setAttribute('aria-busy', 'false');
    renderItems();
    return;
  }
  $('#preview-note').hidden = true;
  const { data, error } = await client.from('recommendations').select('id,profile_id,kind,title,url,note,created_at').eq('is_public', true).order('created_at', { ascending: false }).limit(200);
  if (error) { listEl.setAttribute('aria-busy', 'false'); setToast('Could not load recommendations. Please try again.'); allItems = []; renderItems(); return; }
  const profiles = [...new Set((data || []).map(row => row.profile_id))];
  let profileMap = new Map();
  if (profiles.length) {
    const { data: owners } = await client.from('profiles').select('id,handle,display_name,bio').in('id', profiles);
    profileMap = new Map((owners || []).map(profile => [profile.id, profile]));
  }
  allItems = (data || []).filter(row => profileMap.has(row.profile_id)).map(row => ({ ...row, profile: profileMap.get(row.profile_id) }));
  renderItems();
}
async function loadProfileByHandle(handle) {
  if (!handle || !client) return;
  const { data: profile, error } = await client.from('profiles').select('id,handle,display_name,bio').eq('handle', handle).maybeSingle();
  if (error || !profile) { setToast('That profile could not be found.'); return; }
  publicProfile = profile;
  updateAuthControls();
  renderItems();
  document.title = `${profile.display_name}’s recommendations — Worth Sharing`;
}
async function ensureProfile(user) {
  if (!user?.email_confirmed_at && !user?.confirmed_at) return null;
  let { data: profile } = await client.from('profiles').select('id,handle,display_name,bio').eq('id', user.id).maybeSingle();
  if (profile) return profile;
  const metadata = user.user_metadata || {};
  const handle = String(metadata.handle || '').toLowerCase();
  const displayName = String(metadata.display_name || '').trim();
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(handle) || !displayName) return null;
  const { data, error } = await client.from('profiles').insert({ id: user.id, handle, display_name: displayName, bio: String(metadata.bio || '') }).select('id,handle,display_name,bio').single();
  if (error) {
    if (error.code === '23505') setToast('That profile link is already taken. Try signing up with a different one.');
    else setToast('Email confirmed, but your profile could not be created yet. Please contact support.');
    return null;
  }
  return data;
}
async function initAuth() {
  if (!client) { updateAuthControls(); return; }
  const { data } = await client.auth.getSession();
  if (data.session?.user) {
    currentUser = data.session.user;
    currentProfile = await ensureProfile(currentUser);
  }
  updateAuthControls();
  client.auth.onAuthStateChange((event, session) => {
    queueMicrotask(async () => {
      if (session?.user) {
        currentUser = session.user;
        currentProfile = await ensureProfile(currentUser);
        if (event === 'SIGNED_IN' && currentProfile) setToast('You’re signed in. Your shelf is ready.');
      } else { currentUser = null; currentProfile = null; }
      updateAuthControls();
      await loadAllItems();
    });
  });
}
function activeDialog(dialog) {
  document.body.classList.add('modal-open');
  dialog.showModal();
  dialog.addEventListener('close', () => { if (!authModal.open && !recommendModal.open) document.body.classList.remove('modal-open'); }, { once: true });
}
function openAuth(mode = 'create') {
  if (currentUser && currentProfile) { client.auth.signOut().then(() => setToast('You’re signed out.')); return; }
  if (!client) { setToast('Sign-in will be available once the email-confirmation service is connected.'); return; }
  setAuthMode(mode);
  authMessage.textContent = '';
  activeDialog(authModal);
  setTimeout(() => $('#display-name').focus(), 50);
}
function setAuthMode(mode) {
  document.querySelectorAll('.auth-tab').forEach(tab => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const creating = mode === 'create';
  $('#new-profile-fields').hidden = !creating;
  $('#display-name').required = creating;
  $('#handle').required = creating;
  $('#auth-submit').textContent = creating ? 'Email me a confirmation link' : 'Email me a sign-in link';
}
async function submitAuth(event) {
  event.preventDefault();
  if (!client) return;
  const button = $('#auth-submit');
  const mode = $('.auth-tab.is-active').dataset.mode;
  const email = $('#auth-email').value.trim().toLowerCase();
  const options = { emailRedirectTo: `${location.origin}${location.pathname}` };
  if (mode === 'create') {
    const displayName = $('#display-name').value.trim();
    const handle = $('#handle').value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(handle)) { authMessage.textContent = 'Use 3–30 letters, numbers, dashes, or underscores for your profile link.'; return; }
    options.data = { display_name: displayName, handle };
    options.shouldCreateUser = true;
  } else options.shouldCreateUser = false;
  setBusy(button, true, mode === 'create' ? 'Email me a confirmation link' : 'Email me a sign-in link');
  authMessage.textContent = '';
  const { error } = await client.auth.signInWithOtp({ email, options });
  setBusy(button, false, mode === 'create' ? 'Email me a confirmation link' : 'Email me a sign-in link');
  if (error) { authMessage.textContent = error.message; return; }
  authMessage.textContent = 'Check your inbox for the link. Your public profile appears after you confirm your email.';
}
function openRecommendationForm() {
  if (!currentUser || !currentProfile) { openAuth('signin'); return; }
  recMessage.textContent = '';
  activeDialog(recommendModal);
  setTimeout(() => $('#rec-title').focus(), 50);
}
async function submitRecommendation(event) {
  event.preventDefault();
  if (!client || !currentUser || !currentProfile) { recMessage.textContent = 'Sign in with your confirmed email first.'; return; }
  const button = $('#rec-submit');
  const kind = $('#rec-kind').value;
  const title = $('#rec-title').value.trim();
  const url = safeUrl($('#rec-url').value.trim());
  const note = $('#rec-note').value.trim();
  if (url === '#') { recMessage.textContent = 'Enter a valid link beginning with http:// or https://.'; return; }
  setBusy(button, true, 'Publish recommendation');
  const { error } = await client.from('recommendations').insert({ profile_id: currentUser.id, kind, title, url, note: note || null, is_public: true });
  setBusy(button, false, 'Publish recommendation');
  if (error) { recMessage.textContent = error.message.includes('row-level security') ? 'Confirm your email before publishing.' : error.message; return; }
  recommendModal.close();
  $('#recommend-form').reset();
  setToast('Recommendation added to your shelf.');
  await loadAllItems();
}
async function deleteRecommendation(id) {
  if (!client || !currentUser || !confirm('Remove this recommendation from your profile?')) return;
  const { error } = await client.from('recommendations').delete().eq('id', id).eq('profile_id', currentUser.id);
  if (error) { setToast('Could not remove that recommendation.'); return; }
  setToast('Recommendation removed.');
  await loadAllItems();
}
async function shareUrl(url, title = 'Worth Sharing') {
  try {
    if (navigator.share) await navigator.share({ title, url });
    else { await navigator.clipboard.writeText(url); setToast('Link copied.'); }
  } catch (error) {
    if (error.name !== 'AbortError') setToast('Could not share. Copy the page link from your browser.');
  }
}
function setupForms() {
  $('#auth-open').addEventListener('click', () => openAuth('signin'));
  $('#join-open').addEventListener('click', () => currentUser && currentProfile ? shareUrl(`${location.origin}${location.pathname}?profile=${encodeURIComponent(currentProfile.handle)}`, 'My Worth Sharing profile') : openAuth('create'));
  $('#recommend-open').addEventListener('click', openRecommendationForm);
  $('#empty-add').addEventListener('click', openRecommendationForm);
  $('#auth-form').addEventListener('submit', submitAuth);
  $('#recommend-form').addEventListener('submit', submitRecommendation);
  $('.auth-tabs').addEventListener('click', event => { const tab = event.target.closest('.auth-tab'); if (tab) setAuthMode(tab.dataset.mode); });
  $('#search').addEventListener('input', event => { searchValue = event.target.value.trim().toLowerCase(); renderItems(); });
  filterEl.addEventListener('click', event => {
    const button = event.target.closest('.filter-chip');
    if (!button) return;
    activeFilter = button.dataset.filter;
    addFilterButtons();
    renderItems();
  });
  $('#hero-share').addEventListener('click', () => shareUrl(location.href, 'Worth Sharing — Good things travel'));
  $('#footer-share').addEventListener('click', () => shareUrl(location.href, 'Worth Sharing — Good things travel'));
  document.querySelectorAll('.modal').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); }));
}
function initSelects() {
  $('#rec-kind').innerHTML = TYPES.map(type => `<option value="${esc(type.id)}">${esc(type.singular)}</option>`).join('');
}

addFilterButtons();
initSelects();
setupForms();
await initAuth();
await loadAllItems();
const requestedProfile = new URLSearchParams(location.search).get('profile');
if (requestedProfile) {
  if (client) await loadProfileByHandle(requestedProfile);
  else {
    publicProfile = DEMO[0].profile;
    updateAuthControls();
    renderItems();
  }
}
