FROM python:3.12-slim

# Install tectonic and runtime dependencies
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        curl \
        ca-certificates \
        git \
        libfontconfig1 \
        libgraphite2-3 \
        libharfbuzz0b \
        libssl3 && \
    curl -fsSL https://drop-sh.fullyjustified.net | sh && \
    mv tectonic /usr/local/bin/ && \
    apt-get purge -y curl && \
    apt-get autoremove -y && \
    rm -rf /var/lib/apt/lists/*

# Pre-cache common LaTeX packages (evita download na primeira compilação)
RUN mkdir /tmp/texcache && \
    printf '\\documentclass[12pt,a4paper]{article}\n\
\\usepackage[utf8]{inputenc}\n\
\\usepackage[T1]{fontenc}\n\
\\usepackage[brazilian]{babel}\n\
\\usepackage{amsmath,amssymb}\n\
\\usepackage{geometry}\n\
\\usepackage{graphicx}\n\
\\usepackage{hyperref}\n\
\\usepackage{xcolor}\n\
\\usepackage{listings}\n\
\\usepackage{booktabs}\n\
\\usepackage{fancyhdr}\n\
\\usepackage{natbib}\n\
\\usepackage{tikz}\n\
\\usepackage{float}\n\
\\usepackage{caption}\n\
\\usepackage{subcaption}\n\
\\usepackage{enumitem}\n\
\\usepackage{setspace}\n\
\\usepackage{indentfirst}\n\
\\usepackage{multirow}\n\
\\usepackage{tabularx}\n\
\\usepackage{url}\n\
\\usepackage{mathptmx}\n\
\\usepackage{array}\n\
\\usepackage{colortbl}\n\
\\usepackage{cite}\n\
\\begin{document}\n\
Hello \\textbf{world} \\textit{cache} $E=mc^2$\n\
\\begin{equation}\\int_0^1 x\\,dx\\end{equation}\n\
\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}\n\
\\end{document}\n' > /tmp/texcache/cache.tex && \
    cd /tmp/texcache && tectonic -X compile cache.tex && \
    printf '\\documentclass[conference]{IEEEtran}\n\\usepackage{cite}\n\\begin{document}\ntest \\cite{x}\n\\bibliographystyle{IEEEtran}\n\\bibliography{r}\n\\end{document}\n' > /tmp/texcache/ieee.tex && \
    printf '@misc{x,author={A},title={B},year={2024}}\n' > /tmp/texcache/r.bib && \
    tectonic -X compile /tmp/texcache/ieee.tex || true && \
    printf '\\documentclass[runningheads]{llncs}\n\\begin{document}\ntest \\cite{x}\n\\bibliographystyle{splncs04}\n\\bibliography{r}\n\\end{document}\n' > /tmp/texcache/llncs.tex && \
    tectonic -X compile /tmp/texcache/llncs.tex || true && \
    rm -rf /tmp/texcache

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
