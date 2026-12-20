# 09_SievePrimes.rb — Sieve of Eratosthenes (primes <= 1000)
limit = 1000
flags = Array.new(limit + 1, true)
flags[0] = flags[1] = false

i = 2
while i * i <= limit
  if flags[i]
    j = i * i
    while j <= limit
      flags[j] = false
      j += i
    end
  end
  i += 1
end

primes = []
(2..limit).each { |n| primes << n if flags[n] }
puts "Primes <= #{limit}: count=#{primes.length}, sum=#{primes.reduce(0) { |a, b| a + b }}"
puts "First 15: #{primes[0, 15].inspect}"
