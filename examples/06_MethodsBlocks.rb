# 06_MethodsBlocks.rb — Methods, yield, closures, and Procs
def repeat_with_index(n)
  i = 0
  while i < n
    yield(i)
    i += 1
  end
end

repeat_with_index(4) { |i| puts "Step #{i + 1}: 2^#{i} = #{2 ** i}" }

def make_multiplier(factor)
  Proc.new { |x| x * factor }
end

triple = make_multiplier(3)
puts "triple(7) = #{triple.call(7)}"
puts "triple([2, 4, 6]) = #{[2, 4, 6].map { |n| triple.call(n) }.inspect}"
