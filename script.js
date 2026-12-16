/* =====================================================
   1. DADOS
   Cada tarefa: { id, titulo, subtarefas: [...] }
   Cada subtarefa: { id, texto, prazo, concluida }
   prazo é uma string "AAAA-MM-DD" (ou "" se não tiver)
   ===================================================== */
const STORAGE_KEY = "tarefas";

let tarefas = carregar();

// Guarda qual subtarefa está sendo editada agora (ou null)
let editando = null; // { tarefaId, subId }

// Ordenação e filtro escolhidos em "Categorias" (null = ordem de criação / todas) e texto da busca
let ordem = null; // "nome" | "data" | "vencidas" | "recentes"
let filtro = null; // null (todas) | "pendentes" | "concluidas"
let termoBusca = "";

/* =====================================================
   2. ELEMENTOS DA PÁGINA
   ===================================================== */
const lista = document.getElementById("listaTarefas");
const btnNovaTarefa = document.getElementById("btnNovaTarefa");
const dialog = document.getElementById("dialogNova");
const formNova = document.getElementById("formNova");
const inputTitulo = document.getElementById("inputTitulo");
const btnCancelar = document.getElementById("btnCancelar");
const inputBusca = document.getElementById("inputBusca");
const btnCategorias = document.getElementById("btnCategorias");
const menuCategorias = document.getElementById("menuCategorias");
const linkTodas = document.getElementById("linkTodas");

/* =====================================================
   3. PERSISTÊNCIA (localStorage)
   ===================================================== */
function salvar() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tarefas));
}

function carregar() {
    const texto = localStorage.getItem(STORAGE_KEY);
    return texto ? JSON.parse(texto) : [];
}

/* =====================================================
   4. FUNÇÕES AUXILIARES (cálculos)
   ===================================================== */
function tarefaConcluida(tarefa) {
    return tarefa.subtarefas.length > 0 &&
           tarefa.subtarefas.every(sub => sub.concluida);
}

function progresso(tarefa) {
    const total = tarefa.subtarefas.length;
    if (total === 0) return 0;
    const feitas = tarefa.subtarefas.filter(sub => sub.concluida).length;
    return Math.round((feitas / total) * 100);
}

// Data de hoje no formato "AAAA-MM-DD" (no fuso do usuário)
function hojeISO() {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mes}-${dia}`;
}

// "2026-12-25" -> "25/12/2026"
// Não usamos new Date("2026-12-25") aqui de propósito: ele interpreta como UTC
// e, no Brasil, mostraria um dia a menos.
function formatarData(iso) {
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
}

// Retorna o texto e a classe CSS do prazo da SUBTAREFA, ou null se não houver prazo
function statusPrazo(sub) {
    if (!sub.prazo) return null;

    const data = formatarData(sub.prazo);

    if (sub.concluida) {
        return { classe: "prazo-ok", texto: `✔ Concluída (prazo: ${data})` };
    }

    // Strings no formato AAAA-MM-DD podem ser comparadas direto
    const hoje = hojeISO();
    if (sub.prazo < hoje) {
        return { classe: "prazo-atrasado", texto: `⚠ Atrasada! Prazo: ${data}` };
    }
    if (sub.prazo === hoje) {
        return { classe: "prazo-hoje", texto: `⏰ Vence hoje (${data})` };
    }
    return { classe: "", texto: `📅 Prazo: ${data}` };
}

// Subtarefa vencida = não concluída e com prazo anterior a hoje
function subAtrasada(sub) {
    return !sub.concluida && !!sub.prazo && sub.prazo < hojeISO();
}

// Menor prazo entre as subtarefas pendentes da tarefa (ou null)
function proximoPrazo(tarefa) {
    const prazos = tarefa.subtarefas
        .filter(s => s.prazo && !s.concluida)
        .map(s => s.prazo)
        .sort();
    return prazos.length > 0 ? prazos[0] : null;
}

// Tira acentos e maiúsculas, para a busca ("acai" encontra "Açaí")
function normalizar(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Aplica a busca e a ordenação escolhida (sem alterar o array original)
function tarefasVisiveis() {
    const termo = normalizar(termoBusca.trim());
    // Encontra pelo nome da tarefa OU pelo texto de qualquer subtarefa dela
    const resultado = tarefas.filter(t =>
        normalizar(t.titulo).includes(termo) ||
        t.subtarefas.some(s => normalizar(s.texto).includes(termo))
    ).filter(t => filtro === null || (filtro === "concluidas") === tarefaConcluida(t));

    switch (ordem) {
        case "nome":
            resultado.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
            break;
        case "data":
            // Prazo mais próximo primeiro; tarefas sem prazo pendente vão para o fim
            resultado.sort((a, b) => {
                const pa = proximoPrazo(a), pb = proximoPrazo(b);
                if (pa === pb) return 0;
                if (pa === null) return 1;
                if (pb === null) return -1;
                return pa < pb ? -1 : 1;
            });
            break;
        case "vencidas":
            // Quem tem mais subtarefas vencidas aparece primeiro
            resultado.sort((a, b) =>
                b.subtarefas.filter(subAtrasada).length -
                a.subtarefas.filter(subAtrasada).length);
            break;
        case "recentes":
            resultado.sort((a, b) => b.id - a.id); // id = Date.now() de quando foi criada
            break;
    }
    return resultado;
}

// Evita que texto digitado pelo usuário seja interpretado como HTML
function escapeHTML(texto) {
    return texto
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function buscarTarefa(id) {
    return tarefas.find(t => t.id === id);
}

// Nomes iguais = mesmo texto ignorando maiúsculas, acentos e espaços nas pontas
function nomeTarefaExiste(titulo) {
    const nome = normalizar(titulo.trim());
    return tarefas.some(t => normalizar(t.titulo.trim()) === nome);
}

// Dentro de uma tarefa; ignorarId serve para a subtarefa que está sendo editada
function nomeSubtarefaExiste(tarefa, texto, ignorarId = null) {
    const nome = normalizar(texto.trim());
    return tarefa.subtarefas.some(s => s.id !== ignorarId && normalizar(s.texto.trim()) === nome);
}

/* =====================================================
   5. RENDERIZAÇÃO
   Regra de ouro: os dados mudam primeiro, depois
   chamamos renderizar() para redesenhar a tela.
   ===================================================== */
function renderizar() {
    if (tarefas.length === 0) {
        lista.innerHTML = `<p class="vazio">Nenhuma tarefa ainda. Clique em "+ Nova Tarefa" para começar.</p>`;
        return;
    }

    const visiveis = tarefasVisiveis();
    if (visiveis.length === 0) {
        lista.innerHTML = `<p class="vazio">Nenhuma tarefa encontrada.</p>`;
        return;
    }

    lista.innerHTML = visiveis.map(criarCard).join("");

    // Se há uma subtarefa em edição, coloca o cursor nela
    const campo = lista.querySelector(".input-edicao");
    if (campo) {
        campo.focus();
        campo.select();
    }
}

function criarCard(tarefa) {
    const total = tarefa.subtarefas.length;
    const feitas = tarefa.subtarefas.filter(s => s.concluida).length;
    const pct = progresso(tarefa);

    return `
        <article class="card ${tarefaConcluida(tarefa) ? "card-concluido" : ""}" data-id="${tarefa.id}">
            <header class="card-header">
                <h3 class="card-title">${escapeHTML(tarefa.titulo)}</h3>
                <button class="btn-icone" data-acao="excluir-tarefa" title="Excluir tarefa">🗑</button>
            </header>

            <div class="progresso-info">
                <span>${feitas}/${total} subtarefas</span>
                <span>${pct}%</span>
            </div>
            <div class="barra">
                <div class="barra-preenchida" style="width: ${pct}%"></div>
            </div>

            <ul class="subtarefas">
                ${tarefa.subtarefas.map(sub => criarSubtarefa(tarefa.id, sub)).join("")}
            </ul>

            <form class="form-sub">
                <input type="text" name="texto" class="input-texto-sub" placeholder="Nova subtarefa..." autocomplete="off">
                <input type="date" name="prazo" class="input-prazo-sub" title="Prazo (opcional)" min="${hojeISO()}">
                <button type="submit" class="btn btn-outline">+</button>
            </form>
        </article>
    `;
}

function criarSubtarefa(tarefaId, sub) {
    const estaEditando = editando &&
                         editando.tarefaId === tarefaId &&
                         editando.subId === sub.id;

    // Modo edição: mostra um input no lugar do texto
    if (estaEditando) {
        return `
            <li data-id="${sub.id}" class="sub-edicao">
                <input type="text" class="input-edicao" value="${escapeHTML(sub.texto)}">
                <input type="date" class="input-edicao-prazo" title="Prazo (opcional)" value="${sub.prazo || ""}" min="${hojeISO()}">
            </li>
        `;
    }

    // Modo normal
    const prazo = statusPrazo(sub);

    return `
        <li data-id="${sub.id}" class="${sub.concluida ? "sub-concluida" : ""}">
            <label class="sub-label">
                <input type="checkbox" ${sub.concluida ? "checked" : ""}>
                <span class="sub-conteudo">
                    <span class="sub-texto">${escapeHTML(sub.texto)}</span>
                    ${prazo ? `<small class="sub-prazo ${prazo.classe}">${prazo.texto}</small>` : ""}
                </span>
            </label>
            <div class="sub-acoes">
                <button class="btn-icone" data-acao="editar-sub" title="Editar">✎</button>
                <button class="btn-icone" data-acao="excluir-sub" title="Excluir">✕</button>
            </div>
        </li>
    `;
}

/* =====================================================
   6. AÇÕES (alteram os dados e redesenham a tela)
   ===================================================== */
function criarTarefa(titulo) {
    tarefas.push({
        id: Date.now(),
        titulo: titulo,
        subtarefas: []
    });
    salvar();
    renderizar();
}

function excluirTarefa(tarefaId) {
    const tarefa = buscarTarefa(tarefaId);
    if (!confirm(`Excluir a tarefa "${tarefa.titulo}" e todas as subtarefas?`)) return;

    tarefas = tarefas.filter(t => t.id !== tarefaId);
    salvar();
    renderizar();
}

function adicionarSubtarefa(tarefaId, texto, prazo) {
    const tarefa = buscarTarefa(tarefaId);
    tarefa.subtarefas.push({
        id: Date.now(),
        texto: texto,
        prazo: prazo,
        concluida: false
    });
    salvar();
    renderizar();
}

function alternarSubtarefa(tarefaId, subId) {
    const sub = buscarTarefa(tarefaId).subtarefas.find(s => s.id === subId);
    sub.concluida = !sub.concluida;
    salvar();
    renderizar();
}

function excluirSubtarefa(tarefaId, subId) {
    const tarefa = buscarTarefa(tarefaId);
    tarefa.subtarefas = tarefa.subtarefas.filter(s => s.id !== subId);
    salvar();
    renderizar();
}

function iniciarEdicao(tarefaId, subId) {
    editando = { tarefaId, subId };
    renderizar();
}

function salvarEdicao(li) {
    if (!editando) return;

    const tarefa = buscarTarefa(editando.tarefaId);
    const sub = tarefa.subtarefas.find(s => s.id === editando.subId);

    // O texto só muda se não ficou vazio; se ficou vazio, mantém o antigo
    const campoTexto = li.querySelector(".input-edicao");
    const texto = campoTexto.value.trim();
    if (texto !== "") {
        if (nomeSubtarefaExiste(tarefa, texto, sub.id)) {
            // Continua em edição até o usuário trocar o nome (ou apertar Esc)
            campoTexto.setCustomValidity("Já existe uma subtarefa com esse nome nesta tarefa.");
            campoTexto.reportValidity();
            return;
        }
        sub.texto = texto;
    }

    // O prazo pode ser trocado ou apagado ("" = sem prazo)
    sub.prazo = li.querySelector(".input-edicao-prazo").value;

    salvar();
    editando = null;
    renderizar();
}

function cancelarEdicao() {
    editando = null;
    renderizar();
}

/* =====================================================
   7. EVENTOS
   Usamos "delegação de eventos": em vez de um listener
   por botão (que some a cada renderizar), colocamos UM
   listener no container e descobrimos quem foi clicado.
   ===================================================== */

// --- Cliques nos botões dos cards ---
lista.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-acao]");
    if (!botao) return;

    const card = botao.closest(".card");
    const tarefaId = Number(card.dataset.id);
    const li = botao.closest("li");
    const subId = li ? Number(li.dataset.id) : null;

    switch (botao.dataset.acao) {
        case "excluir-tarefa": excluirTarefa(tarefaId); break;
        case "excluir-sub":    excluirSubtarefa(tarefaId, subId); break;
        case "editar-sub":     iniciarEdicao(tarefaId, subId); break;
    }
});

// --- Marcar/desmarcar checkbox ---
lista.addEventListener("change", (e) => {
    if (!e.target.matches('input[type="checkbox"]')) return;

    const tarefaId = Number(e.target.closest(".card").dataset.id);
    const subId = Number(e.target.closest("li").dataset.id);
    alternarSubtarefa(tarefaId, subId);
});

// --- Adicionar subtarefa (formulário dentro do card) ---
lista.addEventListener("submit", (e) => {
    if (!e.target.matches(".form-sub")) return;
    e.preventDefault(); // impede a página de recarregar

    const input = e.target.elements.texto;
    const texto = input.value.trim();
    if (texto === "") return;

    const tarefaId = Number(e.target.closest(".card").dataset.id);

    if (nomeSubtarefaExiste(buscarTarefa(tarefaId), texto)) {
        input.setCustomValidity("Já existe uma subtarefa com esse nome nesta tarefa.");
        input.reportValidity();
        return;
    }

    adicionarSubtarefa(tarefaId, texto, e.target.elements.prazo.value); // "" se não preencher
});

// --- Digitou de novo: remove o aviso de nome repetido ---
lista.addEventListener("input", (e) => {
    if (e.target.matches(".input-texto-sub, .input-edicao")) {
        e.target.setCustomValidity("");
    }
});

// --- Editar: duplo clique no texto também inicia a edição ---
lista.addEventListener("dblclick", (e) => {
    if (!e.target.matches(".sub-texto")) return;

    const tarefaId = Number(e.target.closest(".card").dataset.id);
    const subId = Number(e.target.closest("li").dataset.id);
    iniciarEdicao(tarefaId, subId);
});

// --- Editar: Enter salva, Esc cancela (vale para o texto e para a data) ---
lista.addEventListener("keydown", (e) => {
    if (!e.target.matches(".input-edicao, .input-edicao-prazo")) return;

    if (e.key === "Enter") salvarEdicao(e.target.closest("li"));
    if (e.key === "Escape") cancelarEdicao();
});

// --- Editar: clicar fora dos campos também salva ---
lista.addEventListener("focusout", (e) => {
    if (!e.target.matches(".input-edicao, .input-edicao-prazo")) return;

    const li = e.target.closest("li");
    // Se o foco só foi de um campo para o outro (texto <-> data), ainda está editando
    if (li.contains(e.relatedTarget)) return;

    if (editando) salvarEdicao(li);
});

// --- Janela de nova tarefa ---
btnNovaTarefa.addEventListener("click", () => {
    formNova.reset();
    inputTitulo.setCustomValidity("");
    dialog.showModal();
    inputTitulo.focus();
});

btnCancelar.addEventListener("click", () => dialog.close());

// Digitou de novo: remove o aviso de nome repetido
inputTitulo.addEventListener("input", () => inputTitulo.setCustomValidity(""));

formNova.addEventListener("submit", (e) => {
    e.preventDefault();

    const titulo = inputTitulo.value.trim();
    if (titulo === "") return;

    if (nomeTarefaExiste(titulo)) {
        inputTitulo.setCustomValidity("Já existe uma tarefa com esse nome.");
        inputTitulo.reportValidity();
        return;
    }

    criarTarefa(titulo);
    dialog.close();
});

// --- Busca: filtra as tarefas pelo nome enquanto digita ---
inputBusca.addEventListener("input", () => {
    termoBusca = inputBusca.value;
    renderizar();
});

// --- Categorias: menu de ordenação ---
btnCategorias.addEventListener("click", (e) => {
    e.stopPropagation();
    menuCategorias.hidden = !menuCategorias.hidden;
});

// Marca no menu (e no "Todas") o que está selecionado agora
function atualizarMenu() {
    menuCategorias.querySelectorAll("[data-ordem]").forEach(b => {
        b.classList.toggle("ativo", b.dataset.ordem === ordem);
    });
    menuCategorias.querySelectorAll("[data-filtro]").forEach(b => {
        b.classList.toggle("ativo", b.dataset.filtro === filtro);
    });
    linkTodas.classList.toggle("ativo", filtro === null);
}

menuCategorias.addEventListener("click", (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;

    if (botao.dataset.ordem) {
        ordem = botao.dataset.ordem;
    }
    if (botao.dataset.filtro) {
        // Clicar de novo no filtro ativo desmarca (volta a mostrar todas)
        filtro = (filtro === botao.dataset.filtro) ? null : botao.dataset.filtro;
    }

    atualizarMenu();
    menuCategorias.hidden = true;
    renderizar();
});

// --- "Todas": remove o filtro de Pendentes/Concluídas ---
linkTodas.addEventListener("click", (e) => {
    e.preventDefault();
    filtro = null;
    atualizarMenu();
    renderizar();
});

// Clicar fora do menu fecha ele
document.addEventListener("click", () => {
    menuCategorias.hidden = true;
});

/* =====================================================
   8. INÍCIO
   ===================================================== */
renderizar();
