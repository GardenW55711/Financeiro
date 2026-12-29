# Barra de ouro do fundo

Modelo 3D próprio, feito do zero (não usa modelo de terceiros). Só precisa rodar de novo para mudar a barra.

    pip install bpy pillow numpy
    mkdir -p f && python3 barra.py 144 560 40   # gera os quadros (uns 15 min)
    python3 pack.py                              # monta os arquivos em assets/
