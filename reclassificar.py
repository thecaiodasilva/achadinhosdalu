import re
import unicodedata

PRODUTOS_JS = "produtos.js"

REGRAS_CATEGORIA = [
    ("Moda", [
        "tenis", "sapato", "sandalia", "bota", "chinelo", "rasteirinha", "salto",
        "vestido", "blusa", "camisa", "camiseta", "calca", "short", "saia", "jaqueta",
        "casaco", "moletom", "conjunto feminino", "cropped", "body", "legging",
        "pijama", "lingerie", "sutia", "calcinha", "biquini", "maio", "moda", "roupa"
    ]),
    ("Beleza", [
        "base", "serum", "hidratante", "perfume", "colonia", "body splash", "batom",
        "gloss", "rimel", "mascara de cilios", "blush", "po compacto", "corretivo",
        "maquiagem", "skincare", "protetor solar", "shampoo", "condicionador",
        "mascara capilar", "oleo capilar", "secador", "chapinha", "prancha", "babyliss",
        "natura", "boticario", "eudora", "creme", "sabonete", "esfoliante", "unha"
    ]),
    ("Acessórios", [
        "bolsa", "mochila", "carteira", "necessaire", "cinto", "oculos", "relogio",
        "brinco", "colar", "pulseira", "anel", "tiara", "presilha", "bone", "chapeu",
        "bijuteria", "joia", "abafador", "auricular"
    ]),
    ("Tech & Praticidade", [
        "fone", "bluetooth", "caixa de som", "smartwatch", "carregador", "cabo",
        "suporte celular", "ring light", "tripe", "camera", "teclado", "mouse",
        "ar condicionado", "ventilador", "climatizador", "umidificador", "aspirador",
        "robo aspirador", "fritadeira", "air fryer", "airfryer", "liquidificador",
        "batedeira", "cafeteira", "sanduicheira", "microondas", "ferro de passar",
        "bicicleta eletrica", "scooter", "patinete", "garrafa termica", "lampada smart"
    ]),
    ("Casa & Decor", [
        "panela", "frigideira", "jogo de jantar", "prato", "taca", "copo", "talher",
        "cesto", "organizador", "pote", "cobre leito", "lencol", "edredom", "travesseiro",
        "toalha", "cortina", "tapete", "almofada", "vaso", "luminaria", "quadro",
        "espelho", "piscina", "cadeira", "mesa", "estante", "prateleira", "cozinha", "banheiro"
    ]),
]

def normalizar(txt: str) -> str:
    txt = unicodedata.normalize("NFD", txt).encode("ascii", "ignore").decode("utf-8")
    return txt.lower()

def detectar_categoria(titulo: str, padrao: str = "Casa & Decor") -> str:
    t = normalizar(titulo)
    for categoria, palavras in REGRAS_CATEGORIA:
        for p in palavras:
            if re.search(rf"\b{re.escape(p)}s?\b", t) or p in t:
                return categoria
    return padrao

def main():
    with open(PRODUTOS_JS, "r", encoding="utf-8") as f:
        conteudo = f.read()

    alterados = 0

    def substituir(match):
        nonlocal alterados
        bloco = match.group(0)
        m_titulo = re.search(r"titulo\s*:\s*['\"](.+?)['\"]", bloco)
        m_cat = re.search(r"categoria\s*:\s*['\"](.+?)['\"]", bloco)
        if not m_titulo or not m_cat:
            return bloco

        titulo = m_titulo.group(1)
        cat_atual = m_cat.group(1)
        nova_cat = detectar_categoria(titulo, cat_atual)

        if nova_cat != cat_atual:
            alterados += 1
            print(f"[corrigido] '{titulo}' -> {cat_atual} => {nova_cat}")
            return re.sub(
                r"(categoria\s*:\s*['\"])(.+?)(['\"])",
                rf"\g<1>{nova_cat}\g<3>",
                bloco,
                count=1
            )
        return bloco

    novo_conteudo = re.sub(r"\{[^{}]*titulo\s*:[^{}]*\}", substituir, conteudo, flags=re.DOTALL)

    with open(PRODUTOS_JS, "w", encoding="utf-8") as f:
        f.write(novo_conteudo)

    print(f"\nConcluído! {alterados} produtos foram movidos para a categoria certa.")

if __name__ == "__main__":
    main()