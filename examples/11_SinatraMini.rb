# 11_SinatraMini.rb — Mini Sinatra-style Web Router DSL in pure mruby!
# Runs in-browser on ritevm.wasm (and on CLI / IBM i PASE ritevm).
# Tip: Put a custom request in "Optional data file & stdin", e.g.:
#   GET /hello/John?lang=Ruby

class SinatraContext
  attr_reader :params
  attr_accessor :status_code, :ctype

  def initialize(params)
    @params = params
    @status_code = 200
    @ctype = "text/html"
  end

  def status(code)
    @status_code = code
  end

  def content_type(ct)
    @ctype = ct
  end
end

module MiniSinatra
  @routes = []

  def self.add_route(verb, pattern, &block)
    @routes << [verb.upcase, pattern, block]
  end

  def self.match_pattern(pattern, path)
    p_parts = pattern.split("/")
    a_parts = path.split("/")
    return nil if p_parts.length != a_parts.length
    captured = {}
    i = 0
    while i < p_parts.length
      pp = p_parts[i]
      ap = a_parts[i]
      if pp.length > 0 && pp[0] == ":"
        captured[pp[1, pp.length - 1]] = ap
      elsif pp != ap
        return nil
      end
      i += 1
    end
    captured
  end

  def self.parse_query(qs)
    out = {}
    return out if !qs || qs == ""
    qs.split("&").each do |pair|
      eq = pair.index("=")
      if eq
        out[pair[0, eq]] = pair[eq + 1, pair.length - eq - 1]
      else
        out[pair] = ""
      end
    end
    out
  end

  def self.dispatch(verb, raw_url)
    verb = verb.upcase
    qidx = raw_url.index("?")
    if qidx
      path = raw_url[0, qidx]
      qparams = parse_query(raw_url[qidx + 1, raw_url.length - qidx - 1])
    else
      path = raw_url
      qparams = {}
    end

    @routes.each do |r_verb, pattern, block|
      next if r_verb != verb
      cap = match_pattern(pattern, path)
      if cap
        merged = qparams.merge(cap)
        ctx = SinatraContext.new(merged)
        body = block.call(ctx)
        return [ctx.status_code, ctx.ctype, body.to_s]
      end
    end
    [404, "text/plain", "404 Not Found: #{verb} #{path}"]
  end
end

def get(pattern, &block)
  MiniSinatra.add_route("GET", pattern, &block)
end

def post(pattern, &block)
  MiniSinatra.add_route("POST", pattern, &block)
end

# ---- Define Sinatra-style routes below! ----

get "/" do |res|
  "<div style='font-family:system-ui,sans-serif;padding:16px'>" +
  "<h1 style='color:#9b1c1c;margin-top:0'>Welcome to MiniSinatra on ritevm!</h1>" +
  "<p>Rendered live from <strong>mruby 3.4.0</strong> running in WebAssembly (zero server).</p>" +
  "<p>Try typing <code>GET /hello/John?lang=Ruby</code> or <code>GET /api/items/42</code> in the bar above!</p></div>"
end

get "/hello/:name" do |res|
  lang = res.params["lang"] || "mruby"
  "<div style='font-family:system-ui,sans-serif;padding:16px;border-left:4px solid #1f883d'>" +
  "<h1 style='margin-top:0'>Hello, #{res.params['name']}!</h1>" +
  "<p>Powered by <strong>#{lang}</strong> on <code>ritevm.wasm</code>.</p></div>"
end

get "/api/items/:id" do |res|
  res.content_type "application/json"
  "{\"id\":#{res.params['id']},\"name\":\"Espresso\",\"price\":3.00}"
end

# ---- Run requests (from stdin if provided, otherwise run demo routes) ----

requests = []
while (line = gets)
  line = line.strip
  requests << line if line.length > 0
end

if requests.empty?
  requests = [
    "GET /",
    "GET /hello/Ruby?lang=mruby+3.4.0",
    "GET /api/items/42",
    "GET /missing"
  ]
end

requests.each do |req|
  sp = req.index(" ")
  verb = sp ? req[0, sp] : "GET"
  url  = sp ? req[sp + 1, req.length - sp - 1].strip : req
  code, ctype, body = MiniSinatra.dispatch(verb, url)
  puts "=== #{verb} #{url} -> HTTP #{code} (#{ctype}) ==="
  puts body
  puts ""
end
