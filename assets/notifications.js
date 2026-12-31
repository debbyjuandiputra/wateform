/**
 * WateForm — panel Notification di dashboard + bintik merah.
 * Memakai _sb, openModal, toast, dan esc dari dashboard.js.
 */
(function () {
  const PROMO = "new_year_plus_promo";
  const list  = document.getElementById("notif-list");

  async function getUser() {
    const { data: { session } } = await _sb.auth.getSession();
    return session?.user || null;
  }

  async function refreshDots() {
    const user = await getUser();
    if (!user) return;
    const { count, error } = await _sb.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    if (error) { console.error("notif badge:", error.message); return; }
    document.querySelectorAll(".notif-dot").forEach(d => (d.hidden = !count));
  }

  async function render() {
    const user = await getUser();
    if (!user) return;
    list.textContent = "Loading…";

    const [notifs, claim] = await Promise.all([
      _sb.from("notifications").select("id, type, title, body, created_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
      _sb.from("promo_claims").select("claimed_at").eq("user_id", user.id).maybeSingle(),
    ]);
    if (notifs.error) { list.textContent = "Failed to load notifications."; return; }
    if (!notifs.data.length) { list.textContent = "No notifications yet."; return; }

    list.innerHTML = notifs.data.map(n => {
      let action = "";
      if (n.type === PROMO && claim.data) {
        action = claim.data.claimed_at
          ? `<button class="btn btn-ghost btn-sm" disabled>Claimed</button>`
          : `<button class="btn btn-solid btn-sm" data-claim>Claim</button>`;
      }
      return `<div class="notif-item">
          <div><strong>${esc(n.title)}</strong><p>${esc(n.body || "")}</p></div>
          ${action}
        </div>`;
    }).join("");

    // Promo tetap dianggap belum dibaca sampai diklaim
    await _sb.from("notifications").update({ is_read: true })
      .eq("user_id", user.id).eq("is_read", false).neq("type", PROMO);
    refreshDots();
  }

  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-claim]");
    if (!btn) return;
    btn.disabled = true;

    const { data, error } = await _sb.rpc("claim_new_year_plus");
    if (error) { toast(error.message, "error"); btn.disabled = false; return; }

    const until = new Date(data.expires_at).toLocaleDateString("en-GB");
    toast(`Your Plus plan is active until ${until}.`);
    btn.textContent = "Claimed";
    refreshDots();
    setTimeout(() => location.reload(), 1800); // muat ulang agar paket baru terpakai
  });

  document.getElementById("ham-notification").addEventListener("click", () => {
    openModal("notif-modal");
    render();
  });
  document.getElementById("ham-btn").addEventListener("click", refreshDots);

  refreshDots();
})();
