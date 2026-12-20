# 02_Math.rb — Arithmetic, integer vs. float division, powers, and Math
a = 17
b = 5

puts "#{a} + #{b} = #{a + b}"
puts "#{a} - #{b} = #{a - b}"
puts "#{a} * #{b} = #{a * b}"
puts "#{a} / #{b} (integer) = #{a / b}, remainder = #{a % b}"
puts "#{a}.0 / #{b} (float) = #{a.to_f / b}"
puts "2 ** 10 = #{2 ** 10}"
puts "sqrt(2) = #{Math.sqrt(2)}"
