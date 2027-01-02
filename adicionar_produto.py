import os
import re
import json
import unicodedata
from io import BytesIO
import requests
from bs4 import BeautifulSoup
from PIL import Image

PRODUTOS_JS = "produtos.js"
PASTA_ASSETS = "assets"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
}

def slugify(texto: str) -> str:
    txt = unicodedata.normalize("NFD", texto).encode("ascii", "ignore").decode("utf-8")
    txt = re.sub(r"[^a-zA-Z0-9]+", "-", txt).strip("-").lower()
    return txt[:32] or "produto"

def detectar_loja(url: str) -> str:
    u = url.lower()
    if "meli.la" in u or "mercadolivre" in u:
        return "Mercado Livre"
    if "shopee" in u or "shope.ee" in u:
        return "Shopee"
    if "tiktok" in u:
        return "TikTok Shop"
    return "Mercado Livre"

def proximo_codigo(conteudo_js: str) -> str:
    nums = [int(n) for n in re.findall(r"codigo\s*:\s*['\"]#(\d+)['\"]", conteudo_js)]
    proximo = (max(nums) + 1) if nums else 1
    return f"#{proximo:02d}"

def parse_preco_br(texto: str):
    if not texto:
        return None
    m = re.search(r"(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?", texto)
    if not m:
        return None
    inteiro = m.group(1).replace(".", "")
    cents = m.group(2) or "00"
    return float(f"{inteiro}.{cents}")





def baixar_e_salvar_webp(url_img: str, nome_base: str) -> str:
    if "mlstatic.com" in url:
        url = re.sub(r"-[A-Z]{1,2}\.(jpg|jpeg|webp|png)$", r"-O.\1", url)
    os.makedirs(PASTA_ASSETS, exist_ok=True)
    caminho = os.path.join(PASTA_ASSETS, f"{nome_base}.webp")
    resp = requests.get(url_img, headers=HEADERS, timeout=15)
    resp.raise_for_status()
    img = Image.open(BytesIO(resp.content)).convert("RGB")
    img.thumbnail((900, 900))
    img.save(caminho, "WEBP", quality=90, method=6)
    return f"./assets/{nome_base}.webp"

def extrair_metadados(url: str) -> dict:
    dados = {
        "titulo": "",
        "preco": None,
        "preco_original": None,
        "desconto": 0,
        "imagem_url": "",
        "avaliacao": 4.8,
        "vendidos": "+1mil vendidos",
    }
    try:
        r = requests.get(url, headers=HEADERS, allow_redirects=True, timeout=15)
        soup = BeautifulSoup(r.text, "html.parser")
        texto_pagina = soup.get_text(" ", strip=True)

        # TÃ­tulo
        og_title = soup.find("meta", property="og:title")
        if og_title and og_title.get("content"):
            dados["titulo"] = og_title["content"].split(" | ")[0].split(" - R$")[0].strip()
        elif soup.title and soup.title.string:
            dados["titulo"] = soup.title.string.split(" | ")[0].strip()

        # Imagem
        og_img = soup.find("meta", property="og:image")
        if og_img and og_img.get("content"):
            dados["imagem_url"] = og_img["content"].strip()

        # PreÃ§o atual (meta tag -> JSON-LD)
        meta_price = soup.find("meta", property="product:price:amount") or soup.find("meta", itemprop="price")
        if meta_price and meta_price.get("content"):
            dados["preco"] = float(meta_price["content"].replace(",", "."))

        for script in soup.find_all("script", type="application/ld+json"):
            try:
                j = json.loads(script.string or "")
                itens = j if isinstance(j, list) else [j]
                for item in itens:
                    offers = item.get("offers")
                    if dados["preco"] is None and isinstance(offers, dict) and offers.get("price"):
                        dados["preco"] = float(str(offers["price"]).replace(",", "."))
                    agg = item.get("aggregateRating")
                    if isinstance(agg, dict) and agg.get("ratingValue"):
                        dados["avaliacao"] = round(float(agg["ratingValue"]), 1)
            except Exception:
                pass

        # PreÃ§o riscado (original) do Mercado Livre: tag <s> ou andes-money-amount--previous
        tag_prev = soup.select_one("s.andes-money-amount--previous, .andes-money-amount--previous, s")
        if tag_prev:
            val_prev = parse_preco_br(tag_prev.get_text(" ", strip=True))
            if val_prev and (dados["preco"] is None or val_prev > dados["preco"]):
                dados["preco_original"] = val_prev

        # PreÃ§o atual fallback: aceita R$ 2.569 (sem centavos) e R$ 198,51 (com centavos)
        if dados["preco"] is None:
            for tag in soup.select(".andes-money-amount"):
                classes = " ".join(tag.get("class", []))
                if "previous" in classes:
                    continue
                val = parse_preco_br(tag.get_text(" ", strip=True))
                if val and val > 0:
                    dados["preco"] = val
                    break

        if dados["preco"] is None:
            m = re.search(r"R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)", texto_pagina)
            if m:
                dados["preco"] = parse_preco_br(m.group(1))

        # Desconto: busca "XX% OFF" direto na pÃ¡gina do ML
        tag_desc = soup.select_one(".andes-money-amount__discount, [class*='discount']")
        if tag_desc:
            m_desc = re.search(r"(\d{1,2})\s*%", tag_desc.get_text())
            if m_desc:
                dados["desconto"] = int(m_desc.group(1))
        if not dados["desconto"]:
            m_off = re.search(r"(\d{1,2})\s*%\s*OFF", texto_pagina, flags=re.IGNORECASE)
            if m_off:
                dados["desconto"] = int(m_off.group(1))

        # Se achou preÃ§o original e atual, calcula o desconto (ou vice-versa)
        if dados["preco"] and dados["preco_original"] and not dados["desconto"]:
            dados["desconto"] = round(((dados["preco_original"] - dados["preco"]) / dados["preco_original"]) * 100)
        elif dados["preco"] and dados["desconto"] and not dados["preco_original"]:
            dados["preco_original"] = round(dados["preco"] / (1 - dados["desconto"] / 100), 2)

        # Vendidos (ex: "+50mil vendidos", "+1000 vendidos")
        m_vend = re.search(r"(\+?\d+(?:\.\d+)?\s*(?:mil)?\s*vendidos)", texto_pagina, flags=re.IGNORECASE)
        if m_vend:
            dados["vendidos"] = re.sub(r"\s+", " ", m_vend.group(1)).replace(" mil", "mil").strip()

    except Exception as e:
        print(f"[aviso] NÃ£o foi possÃ­vel extrair tudo automaticamente: {e}")

    return dados

def inserir_no_produtos_js(bloco_js: str):
    with open(PRODUTOS_JS, "r", encoding="utf-8") as f:
        conteudo = f.read()

    inicio_idx = conteudo.find("const PRODUTOS = [")
    if inicio_idx == -1:
        raise RuntimeError("NÃ£o encontrei 'const PRODUTOS = [' em produtos.js")

    fim_idx = conteudo.rfind("]")
    if fim_idx == -1 or fim_idx < inicio_idx:
        raise RuntimeError("NÃ£o encontrei o ']' fechando PRODUTOS em produtos.js")

    antes = conteudo[:fim_idx].rstrip()
    if antes and not antes.endswith(",") and not antes.endswith("["):
        antes += ","

    novo_conteudo = f"{antes}\n{bloco_js}\n{conteudo[fim_idx:]}"

    with open(PRODUTOS_JS, "w", encoding="utf-8") as f:
        f.write(novo_conteudo)

def main():
    if not os.path.exists(PRODUTOS_JS):
        print(f"Erro: {PRODUTOS_JS} nÃ£o encontrado nesta pasta.")
        return

    link = input("Cole o link de afiliado (ex: https://meli.la/...): ").strip()
    if not link:
        return

    with open(PRODUTOS_JS, "r", encoding="utf-8") as f:
        conteudo_js = f.read()

    codigo = proximo_codigo(conteudo_js)
    loja = detectar_loja(link)

    print("Buscando dados completos do produto...")
    info = extrair_metadados(link)

    titulo = input(f"TÃ­tulo [{info['titulo']}]: ").strip() or info["titulo"] or "Produto"

    # Trava de seguranÃ§a: nunca permite salvar produto com preÃ§o R$ 0,00
    preco_sug = f"{info['preco']:.2f}" if info["preco"] else ""
    while True:
        preco_in = input(f"PreÃ§o atual [{preco_sug}]: ").strip() or preco_sug
        if not preco_in:
            print("[erro] PreÃ§o obrigatÃ³rio! Digite o valor do produto.")
            continue
        try:
            preco = float(preco_in.replace(",", "."))
        except ValueError:
            print("[erro] Valor invÃ¡lido. Digite algo como 198.51 ou 2569.")
            continue
        if preco <= 0:
            print("[erro] O preÃ§o nÃ£o pode ser R$ 0,00. Digite um valor vÃ¡lido.")
            continue
        break

    orig_sug = f"{info['preco_original']:.2f}" if info["preco_original"] else ""
    orig_in = input(f"PreÃ§o original [{orig_sug}]: ").strip() or orig_sug
    preco_original = float(orig_in.replace(",", ".")) if orig_in else None

    if preco_original and preco > 0:
        desconto = info["desconto"] or round(((preco_original - preco) / preco_original) * 100)
    else:
        desconto = info["desconto"] or 0

    categorias = ["Casa & Decor", "Moda", "Beleza", "AcessÃ³rios", "Tech & Praticidade", "PromoÃ§Ãµes"]
    print("Categorias: " + " | ".join(f"{i+1}={c}" for i, c in enumerate(categorias)))
    cat_in = input("NÃºmero da categoria [1]: ").strip()
    categoria = categorias[int(cat_in) - 1] if cat_in.isdigit() and 1 <= int(cat_in) <= len(categorias) else categorias[0]

    prod_id = slugify(titulo)
    img_url = info["imagem_url"]
    img_in = input("URL da imagem (Enter p/ usar detectada): ").strip()
    if img_in:
        img_url = img_in

    caminho_img = f"./assets/{prod_id}.webp"
    if img_url.startswith("http"):
        try:
            caminho_img = baixar_e_salvar_webp(img_url, prod_id)
            print(f"[ok] Imagem salva em {caminho_img}")
        except Exception as e:
            print(f"[aviso] Falha ao baixar imagem ({e}). Usando URL direta.")


