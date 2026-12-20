# 03_IfElse.rb — Conditionals, elsif, unless, and case/when
def letter_grade(score)
  if score >= 90
    "A"
  elsif score >= 80
    "B"
  elsif score >= 70
    "C"
  elsif score >= 60
    "D"
  else
    "F"
  end
end

[95, 83, 72, 64, 51].each do |s|
  grade = letter_grade(s)
  status = (grade == "F") ? "needs review" : "passing"
  puts "Score #{s} -> #{grade} (#{status})"
end
