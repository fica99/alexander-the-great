#!/bin/sh
# Joins the rendered parts and the sound: sh film/join.sh <folder with a,b,c,d.mp4> <sound.wav> <out.mp4>
ffmpeg -v error -y -i "$1/a.mp4" -i "$1/b.mp4" -i "$1/c.mp4" -i "$1/d.mp4" -i "$2" -filter_complex "[0:v][1:v][2:v][3:v]concat=n=4[v]" -map "[v]" -map 4:a -c:v libx264 -preset slow -crf 17 -maxrate 24M -bufsize 48M -profile:v high -pix_fmt yuv420p -r 60 -g 120 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -ar 48000 -t 72 -movflags +faststart "$3"
