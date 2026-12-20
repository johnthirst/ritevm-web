# 10_Mandelbrot.rb — ASCII Mandelbrot Fractal
chars = " .:-=+*#%@"
24.times do |y|
  ci = (y - 12.0) / 10.0
  line = ""
  60.times do |x|
    cr = (x - 40.0) / 20.0
    zr = 0.0
    zi = 0.0
    iter = 0
    while iter < 40 && (zr * zr + zi * zi) <= 4.0
      nr = zr * zr - zi * zi + cr
      zi = 2.0 * zr * zi + ci
      zr = nr
      iter += 1
    end
    idx = (iter * (chars.length - 1)) / 40
    line << chars[idx]
  end
  puts line
end
