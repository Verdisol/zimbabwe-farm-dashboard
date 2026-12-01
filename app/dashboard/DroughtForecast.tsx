    fetch(`${API_URL}/api/drought/${encodeURIComponent(district)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
        return res.json()
      })
      .then((data) => {
        setData(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error("API Error:", err) // This prints the real error to the console
        setError(`Could not load AI forecast: ${err.message}`)
        setLoading(false)
      })
