"""Assemble Sampling_ADC_Explorer.html: style and plot helpers of the DSP
Sampling Explorer (/home/shared/dsp/slides/sampling) + body.html + page.js."""
import os
H = os.path.dirname(os.path.abspath(__file__))
dsp = open('/home/shared/dsp/slides/sampling/Sampling_Explorer.html').read().split('\n')
head = '\n'.join(dsp[:133])           # up to </style>
head = head.replace('<title>Sampling Explorer</title>',
  '<title>Sampling &amp; ADC Explorer</title>\n<meta name="claude:search" content="Interactive companion page for a circuit design lecture on sampling and analog-to-digital conversion. '
  'Sliders change sampling rate, resolution, jitter, oversampling ratio and dither; canvas plots show the sample and hold staircase, aliasing and folding, quantization and jitter noise, spectra, averaging and a sigma-delta bit stream. '
  'Also known as an ADC simulator or Nyquist and quantization noise explorer.">')
helpers = [l for l in dsp[293:426] if not l.startswith('const gT')]
js = '\n'.join(helpers)
out = head + '\n</head>\n' + open(os.path.join(H, 'body.html')).read() + \
      '\n<script>\n(() => {\n"use strict";\n' + js + '\n' + open(os.path.join(H, 'page.js')).read()
open(os.path.join(H, '..', 'Sampling_ADC_Explorer.html'), 'w').write(out)
print(len(out))
