
(() => {
  const CATEGORIES = [
    "Carro", "Pais", "Investimento", "Jantar/Almoço",
    "Fim de Semana", "Extras", "Euromilhões", "Apostas",
    "Encomendas", "Vodafone", "Cabelo", "Ginasio", "Outros"
  ];

  const $ = id => document.getElementById(id);

  const fmt = n =>
    new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR"
    }).format(Number(n) || 0);

  const cfg = window.MYFINANCE_CONFIG || {};

  if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseKey) {
    alert("Configuração do Supabase em falta. Verifica o ficheiro config.js.");
    return;
  }

  const client = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseKey
  );

  let user = null;
  let movements = [];
  let budgets = [];

  const today = new Date();

  $("date").value = today.toISOString().slice(0, 10);
  $("month").value = today.toISOString().slice(0, 7);

  $("category").innerHTML = CATEGORIES
    .map(c => `<option>${c}</option>`)
    .join("");

  function message(t, bad = false) {
    $("authmsg").textContent = t;
    $("authmsg").className = bad ? "hint error" : "hint";
  }

  function showAuth() {
    $("auth").classList.remove("hidden");
    $("app").classList.add("hidden");
    $("logout").classList.add("hidden");
  }

  function showApp() {
    $("auth").classList.add("hidden");
    $("app").classList.remove("hidden");
    $("logout").classList.remove("hidden");
  }

  async function authAction(kind) {
    try {
      const email = $("email").value.trim();
      const password = $("password").value;

      if (!email || !password) {
        message("Preenche o email e a password.", true);
        return;
      }

      message("A processar...");

      const res = kind === "signup"
        ? await client.auth.signUp({ email, password })
        : await client.auth.signInWithPassword({ email, password });

      if (res.error) {
        message(res.error.message, true);
        return;
      }

      if (kind === "signup" && !res.data.session) {
        message("Conta criada. Confirma o email e depois inicia sessão.");
        return;
      }

      if (!res.data.session) {
        message("Não foi possível iniciar a sessão.", true);
        return;
      }

      user = res.data.user;
      message("Sessão iniciada.");

    } catch (error) {
      console.error("Erro de autenticação:", error);
      message("Erro ao iniciar sessão: " + error.message, true);
    }
  }

  $("signin").addEventListener("click", () => authAction("signin"));
  $("signup").addEventListener("click", () => authAction("signup"));

  $("logout").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();

    if (error) {
      message(error.message, true);
      return;
    }

    user = null;
    movements = [];
    budgets = [];
    showAuth();
  });

  async function loadData(currentUser) {
    try {
      if (!currentUser) {
        user = null;
        movements = [];
        budgets = [];
        showAuth();
        return;
      }

      user = currentUser;

      const [m, b] = await Promise.all([
        client
          .from("movimentos")
          .select("*")
          .eq("user_id", user.id)
          .order("data", { ascending: false })
          .limit(1000),

        client
          .from("orcamentos")
          .select("*")
          .eq("user_id", user.id)
          .order("categoria")
      ]);

      if (m.error) throw m.error;
      if (b.error) throw b.error;

      movements = m.data || [];
      budgets = b.data || [];

      const present = new Set(budgets.map(x => x.categoria));
      const missing = CATEGORIES.filter(c => !present.has(c));

      if (missing.length) {
        const ins = await client
          .from("orcamentos")
          .insert(missing.map(c => ({
            user_id: user.id,
            categoria: c,
            limite: 0
          })));

        if (ins.error) throw ins.error;

        const refreshed = await client
          .from("orcamentos")
          .select("*")
          .eq("user_id", user.id)
          .order("categoria");

        if (refreshed.error) throw refreshed.error;

        budgets = refreshed.data || [];
      }

      showApp();
      render();

    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      message("Erro ao carregar dados: " + error.message, true);
    }
  }

  function render() {
    const month = $("month").value;

    const rows = movements.filter(x =>
      !month || String(x.data).slice(0, 7) === month
    );

    const inc = rows
      .filter(x => x.tipo === "receita")
      .reduce((s, x) => s + Number(x.valor), 0);

    const exp = rows
      .filter(x => x.tipo === "despesa")
      .reduce((s, x) => s + Number(x.valor), 0);

    $("income").textContent = fmt(inc);
    $("expense").textContent = fmt(exp);
    $("balance").textContent = fmt(inc - exp);

    $("transactions").innerHTML = rows.length
      ? rows.map(x => `
        <article class="transaction">
          <div>
            <b>${esc(x.descricao)}</b>
            <small>${esc(x.categoria)} · ${esc(x.data)}</small>
            ${x.notas ? `<small>${esc(x.notas)}</small>` : ""}
          </div>
          <strong class="${x.tipo}">
            ${x.tipo === "receita" ? "+" : "−"} ${fmt(x.valor)}
          </strong>
          <button class="delete" data-id="${x.id}" aria-label="Apagar movimento">×</button>
        </article>
      `).join("")
      : '<p class="hint">Ainda não existem movimentos neste mês.</p>';

    $("budgetList").innerHTML = CATEGORIES.map(c => {
      const b = budgets.find(x => x.categoria === c);

      return `
        <label class="budgetrow">
          ${esc(c)}
          <span>
            <input
              type="number"
              min="0"
              step="0.01"
              data-cat="${esc(c)}"
              value="${b ? Number(b.limite) : 0}"
            > €
          </span>
        </label>
      `;
    }).join("");
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  $("movementForm").addEventListener("submit", async e => {
    e.preventDefault();

    if (!user) {
      message("Tens de iniciar sessão.", true);
      return;
    }

    const payload = {
      user_id: user.id,
      tipo: $("type").value,
      valor: Number($("amount").value),
      descricao: $("description").value.trim(),
      categoria: $("category").value,
      data: $("date").value,
      notas: $("notes").value.trim() || null
    };

    const { data, error } = await client
      .from("movimentos")
      .insert(payload)
      .select()
      .single();

    if (error) {
      alert("Não foi possível guardar: " + error.message);
      return;
    }

    movements.unshift(data);

    $("movementForm").reset();
    $("date").value = today.toISOString().slice(0, 10);

    render();
  });

  $("transactions").addEventListener("click", async e => {
    const btn = e.target.closest("[data-id]");
    if (!btn || !user) return;

    if (!confirm("Apagar este movimento?")) return;

    const { error } = await client
      .from("movimentos")
      .delete()
      .eq("id", btn.dataset.id)
      .eq("user_id", user.id);

    if (error) {
      alert(error.message);
      return;
    }

    movements = movements.filter(x => x.id !== btn.dataset.id);
    render();
  });

  $("month").addEventListener("change", render);

  $("saveBudgets").addEventListener("click", async () => {
    if (!user) return;

    const values = [...document.querySelectorAll("[data-cat]")].map(el => ({
      user_id: user.id,
      categoria: el.dataset.cat,
      limite: Number(el.value) || 0
    }));

    const { error } = await client
      .from("orcamentos")
      .upsert(values, { onConflict: "user_id,categoria" });

    if (error) {
      alert("Erro ao guardar orçamentos: " + error.message);
      return;
    }

    budgets = values;
    alert("Orçamentos guardados.");
  });

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(x =>
        x.classList.toggle("active", x === btn)
      );

      document.querySelectorAll(".tabpage").forEach(x =>
        x.classList.toggle("hidden", x.id !== btn.dataset.tab)
      );
    });
  });

  client.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      user = session.user;

      setTimeout(() => {
        loadData(session.user);
      }, 0);

    } else {
      user = null;
      movements = [];
      budgets = [];
      showAuth();
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .catch(error => console.error("Erro no Service Worker:", error));
    });
  }
  setInterval(() => {
  if (user) {
    loadData(user);
  }
}, 5000);
})();
