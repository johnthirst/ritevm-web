# 04_Loops.rb — times, while, ranges, and step
print "Countdown: "
5.downto(1) { |n| print "#{n}... " }
puts "Liftoff!"

sum = 0
i = 1
while i <= 100
  sum += i
  i += 1
end
puts "Sum 1..100 = #{sum}"

evens = []
(1..20).each { |n| evens << n if n % 2 == 0 }
puts "Evens: #{evens.inspect}"
