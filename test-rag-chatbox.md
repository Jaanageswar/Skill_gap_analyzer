# 🧪 RAG Chatbox Testing Guide

## 🎯 **How to Test Your RAG-Enabled Chatbox**

### **1. Start Your Application**
```bash
# Make sure your server is running
npx cds serve
# Application should be available at http://localhost:4004
```

### **2. Open the Chatbox**
- Look for the floating chat button (💬) on the bottom-right of any page
- Click it to open the AI chat dialog
- You should see the new welcome message mentioning "REAL employee data"

---

## 🔍 **Test Queries to Try**

### **Employee Information Queries:**
```
1. "List all employees"
2. "Tell me about John Smith"
3. "What is Sarah's performance score?"
4. "Show me all employee roles"
5. "Who are the software developers?"
```

### **Skill-Based Queries:**
```
1. "Who has JavaScript skills?"
2. "Show me all employees with React skills"
3. "What skills does John have?"
4. "List all technical skills"
5. "Who has the highest skill levels?"
```

### **Training and Course Queries:**
```
1. "What training courses are available?"
2. "Show me JavaScript courses"
3. "Which employees completed courses?"
4. "What courses are pending?"
5. "List all training platforms"
```

### **Performance Analysis:**
```
1. "Show me performance scores"
2. "Who has the highest performance?"
3. "Compare employee performance"
4. "Show training progress"
5. "Which employees need improvement?"
```

---

## ✅ **Expected Behavior**

### **BEFORE RAG (Hallucinating):**
```
User: "Tell me about John Smith"
AI: "John Smith is a fictional employee I'm creating. He might be a manager with 5 years experience..." ❌
```

### **AFTER RAG (Real Data):**
```
User: "Tell me about John Smith"
AI: "John Smith (ID: 101) is a Software Developer with a performance score of 85. His current skills include:
• JavaScript: Level 4/5 (Technical)
• React: Level 3/5 (Technical)
• Communication: Level 2/5 (Soft Skills)
He has completed 2 courses and has 1 pending course assignment." ✅
```

---

## 🔧 **Testing Features**

### **1. Data Refresh Test:**
1. Ask about employees
2. Go to Data Management page and add a new employee
3. Return to chatbox and click "Refresh Data"
4. Ask about employees again - should include the new employee

### **2. Cache Test:**
1. Ask the same question multiple times quickly
2. Should get consistent answers (using cached data)
3. Wait 5+ minutes and ask again
4. Should fetch fresh data automatically

### **3. Error Handling Test:**
1. Turn off your server (stop `npx cds serve`)
2. Try asking questions in the chatbox
3. Should get graceful error messages
4. Restart server and try again

---

## 🐛 **Troubleshooting**

### **If Chatbox Doesn't Appear:**
1. Check browser console for errors
2. Ensure FloatingChatBox.css is loaded
3. Verify App.controller.js includes chatbox initialization

### **If Getting Generic Responses:**
1. Check if data is being fetched (browser Network tab)
2. Verify OData service is running at `/odata/v4/employee/`
3. Check console for RAG data loading messages

### **If API Errors:**
1. Verify GROQ API key is valid
2. Check network connectivity
3. Look for rate limiting messages

---

## 📊 **Verification Checklist**

### **✅ RAG System Working If:**
- [ ] AI mentions specific employee names from your database
- [ ] Performance scores match your actual data
- [ ] Skill levels are accurate (1-5 scale)
- [ ] Training courses reference real platforms/links
- [ ] Responses are consistent with database content
- [ ] "Refresh Data" button updates information

### **❌ Still Hallucinating If:**
- [ ] AI mentions employees not in your database
- [ ] Performance scores are made up
- [ ] Skill information doesn't match reality
- [ ] Generic responses without specific data
- [ ] Inconsistent information across queries

---

## 🎯 **Sample Test Conversation**

```
You: "Hi, can you help me with employee information?"

AI: "👋 Hi! I'm your AI assistant with access to REAL employee data! I can help you with specific employee information, skills, performance scores, and training recommendations. What would you like to know?"

You: "List all employees"

AI: "Based on current data, here are all employees:
• John Smith (ID: 101) - Software Developer, Performance: 85
• Sarah Johnson (ID: 102) - Frontend Developer, Performance: 92
• Mike Wilson (ID: 103) - Senior Developer, Performance: 88
• Lisa Chen (ID: 104) - UI/UX Designer, Performance: 90
• David Brown (ID: 105) - Project Manager, Performance: 87"

You: "Tell me about John Smith's skills"

AI: "John Smith (ID: 101) is a Software Developer with the following skills:
• JavaScript: Level 4/5 (Technical)
• React: Level 3/5 (Technical)
• Node.js: Level 3/5 (Technical)
• Communication: Level 2/5 (Soft Skills)
• Problem Solving: Level 4/5 (Soft Skills)

He has a performance score of 85 and has completed 2 training courses with 1 course still pending."

You: "What JavaScript courses are available?"

AI: "Here are the available JavaScript training courses:
• Advanced JavaScript Concepts (Udemy)
  Link: https://www.udemy.com/course/advanced-javascript/
• JavaScript Fundamentals (Coursera)
  Link: https://www.coursera.org/learn/javascript-basics/
• Modern JavaScript Development (Pluralsight)
  Link: https://www.pluralsight.com/courses/modern-javascript/"
```

---

## 🚀 **Success Indicators**

### **Your RAG system is working correctly if:**

1. **Specific Data**: AI references actual employee names, IDs, and roles
2. **Accurate Numbers**: Performance scores and skill levels match database
3. **Real Courses**: Training recommendations show actual platforms and links
4. **Consistent Responses**: Same questions yield same factual answers
5. **Fresh Data**: Refresh button updates information from database
6. **No Hallucination**: No made-up employees or fictional information

### **Performance Metrics:**
- **Response Time**: Should be 2-5 seconds for most queries
- **Data Freshness**: Updates within 5 minutes or on manual refresh
- **Accuracy**: 100% match with database content
- **Coverage**: Can answer questions about all entities (employees, skills, courses)

---

## 📝 **Test Results Template**

```
Date: ___________
Tester: ___________

✅ PASSED TESTS:
□ Employee listing shows real names
□ Performance scores are accurate
□ Skill levels match database (1-5)
□ Training courses show real platforms
□ Refresh button works
□ No hallucinated information

❌ FAILED TESTS:
□ [List any issues found]

📊 PERFORMANCE:
- Average response time: _____ seconds
- Data accuracy: _____%
- Cache refresh working: Yes/No

💬 SAMPLE RESPONSES:
[Paste a few sample Q&A exchanges]

🎯 OVERALL RATING: ___/10
```

Use this guide to thoroughly test your RAG-enabled chatbox and ensure it's providing accurate, real-time information from your employee database! 🎉
