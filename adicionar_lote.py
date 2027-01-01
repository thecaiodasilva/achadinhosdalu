import os
from adicionar_produto import (
    PRODUTOS_JS,
    detectar_loja,
    proximo_codigo,
    extrair_metadados,
    slugify,
    baixar_e_salvar_webp,
    inserir_no_produtos_js,
)
from reclassificar import detectar_categoria

ARQUIVO_LINKS = "links.txt"
CATEGORIA_PADRAO = "Casa & Decor"


def main():
    if not os.path.exists(PRODUTOS_JS):
        print(f"Erro: {PRODUTOS_JS} não encontrado.")
        return

    if not os.path.exists(ARQUIVO_LINKS):
        with open(ARQUIVO_LINKS, "w", encoding="utf-8") as f:
            f.write("# Cole um link por linha (opcional: link | Categoria)\n")
        print(f"Criei o arquivo {ARQUIVO_LINKS}. Cole seus links lá e rode de novo!")
        return

    with open(ARQUIVO_LINKS, "r", encoding="utf-8") as f:
        linhas = [l.strip() for l in f if l.strip() and not l.strip().startswith("#")]

    if not linhas:
        print(f"Nenhum link encontrado em {ARQUIVO_LINKS}.")
        return

    adicionados = 0
    pulados = 0
    falhas = []

    for i, linha in enumerate(linhas, 1):
        partes = [p.strip() for p in linha.split("|")]
        link = partes[0]
        categoria_forcada = partes[1] if len(partes) > 1 and partes[1] else None

        with open(PRODUTOS_JS, "r", encoding="utf-8") as f:
            conteudo_js = f.read()

        if link in conteudo_js:
            print(f"[{i}/{len(linhas)}] Já existe no produtos.js, pulando: {link}")
            pulados += 1
            continue

        print(f"\n[{i}/{len(linhas)}] Processando: {link} ...")
        info = extrair_metadados(link)

        # Trava de segurança: não salva produto sem preço válido
        if not info["preco"] or info["preco"] <= 0:
            print(f"  [falha] Preço não detectado (ficou {info['preco']}). Pulado para não entrar R$ 0,00.")
            falhas.append(link)
            continue

        titulo = info["titulo"] or "Produto"
        categoria = categoria_forcada or detectar_categoria(titulo, CATEGORIA_PADRAO)
        prod_id = slugify(titulo)
        codigo = proximo_codigo(conteudo_js)
        loja = detectar_loja(link)

        caminho_img = f"./assets/{prod_id}.webp"
        if info["imagem_url"].startswith("http"):
            try:
                caminho_img = baixar_e_salvar_webp(info["imagem_url"], prod_id)
            except Exception as e:
                print(f"  [aviso] Falha ao baixar imagem ({e}). Usando URL direta.")
                caminho_img = info["imagem_url"]

        titulo_js = titulo.replace("'", "\\'")
        preco = info["preco"]
        preco_orig = info["preco_original"]
        preco_orig_js = f"{preco_orig:.2f}" if preco_orig else "null"
        desconto = info["desconto"] or (
            round(((preco_orig - preco) / preco_orig) * 100) if preco_orig else 0
        )

        bloco = f"""  {{
    id: '{prod_id}',
    codigo: '{codigo}',
    titulo: '{titulo_js}',
    categoria: '{categoria}',
    preco: {preco:.2f},
    precoOriginal: {preco_orig_js},
    desconto: {desconto},
    loja: '{loja}',
    imagem: '{caminho_img}',
    linkAfiliado: '{link}',
    avaliacao: {info['avaliacao']},
    vendidos: '{info['vendidos']}',
    vendedor: '{loja}',
    oficial: false,
    destaque: true
  }}"""

        inserir_no_produtos_js(bloco)
        print(f"  [ok] {codigo} {titulo} | {categoria} | R$ {preco:.2f} (de {preco_orig_js}, -{desconto}%)")
        adicionados += 1

    print("\n--- Resumo ---")
    print(f"Adicionados: {adicionados} | Pulados (duplicados): {pulados} | Falhas (preço): {len(falhas)}")
    if falhas:
        with open("links_falha.txt", "w", encoding="utf-8") as f:
            f.write("\n".join(falhas) + "\n")
        print("Os links que falharam foram salvos em links_falha.txt para você revisar.")


if __name__ == "__main__":
    main()