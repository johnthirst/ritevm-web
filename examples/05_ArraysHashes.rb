# 05_ArraysHashes.rb — Arrays, Hashes, map, select, and reduce
nums = [3, 1, 4, 1, 5, 9, 2, 6]
puts "Sorted unique: #{nums.uniq.sort.inspect}"
puts "Squares: #{nums.map { |n| n * n }.inspect}"
puts "Greater than 3: #{nums.select { |n| n > 3 }.inspect}"

menu = {
  "Espresso" => 3.00,
  "Latte"    => 4.75,
  "Matcha"   => 5.25,
  "Brownie"  => 3.50
}

menu.each { |item, price| puts "#{item}: $#{price}" }
total = menu.values.reduce(0.0) { |acc, p| acc + p }
puts "All 4 items total: $#{total}"
