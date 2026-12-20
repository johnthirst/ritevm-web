# 08_Fibonacci.rb — Recursive and iterative Fibonacci
def fib_rec(n)
  return n if n <= 1
  fib_rec(n - 1) + fib_rec(n - 2)
end

def fib_iter(n)
  a, b = 0, 1
  n.times { a, b = b, a + b }
  a
end

puts "fib_rec(22)  = #{fib_rec(22)}"
puts "fib_iter(50) = #{fib_iter(50)}"
