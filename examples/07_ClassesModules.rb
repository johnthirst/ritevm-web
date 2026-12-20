# 07_ClassesModules.rb — Classes, Modules, Mixins, and inheritance
module Describable
  def summary
    "#{self.class}: #{label}"
  end
end

class Item
  include Describable
  attr_reader :name, :price

  def initialize(name, price)
    @name = name
    @price = price
  end

  def label
    "#{@name} ($#{@price})"
  end
end

cart = [
  Item.new("Espresso", 3.00),
  Item.new("Latte", 4.75),
  Item.new("Brownie", 3.50)
]

cart.each { |it| puts it.summary }
total = cart.reduce(0.0) { |sum, it| sum + it.price }
puts "Total: $#{total}"
