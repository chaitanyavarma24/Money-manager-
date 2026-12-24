// 31 real-world debit/credit SMS shapes from Indian banks, payment banks and card issuers.
import { parseSms } from '../src/ingestion/parse';
const T = Date.parse('2026-12-24T10:00:00+05:30');
const cases: [string,string,string,number,string?][] = [
 ['JD-SBIUPI','Dear UPI user A/C X1234 debited by 250.0 on date 24Dec26 trf to SWIGGY Refno 435812345678. If not u? call 1800111109. -SBI','expense',250,'SWIGGY'],
 ['VM-SBIINB','Dear SBI User, your A/c X1234-credited by Rs.5000 on 24Dec26 transfer from RAMESH K Ref No 435812345679 -SBI','income',5000],
 ['AD-KOTAKB','Sent Rs.120.00 from Kotak Bank AC X1234 to chaiwala@ybl on 24-12-26.UPI Ref 435812345670. Not you, https://kotak.com/KBANKT/Fraud','expense',120],
 ['VK-AXISBK','INR 250.00 debited\nA/c no. XX1234\n24-12-26, 10:11:12\nUPI/P2M/435812345671/SWIGGY\nNot you? SMS BLOCKUPI Cust ID to 919951860002\nAxis Bank','expense',250],
 ['VM-AXISBK','Spent\nCard no. XX5678\nINR 1299\n24-12-26 10:11:12\nAMAZON\nAvl Lmt INR 48701\nSMS BLOCK 5678 to 919951860002, if not you - Axis Bank','expense',1299],
 ['BP-BOBTXN','Rs.500.00 Dr. from A/C XXXXXX1234 and Cr. to zomato@hdfcbank. Ref:435812345672. AvlBal:Rs10230.50(2026:12:24 10:11:12). Not you? Call 18005700-BOB','expense',500],
 ['VM-CANBNK','An amount of INR 1,500.00 has been DEBITED to your account XXX1234 on 24/12/2026 towards UPI/435812345673/DMART. Total Avail.bal INR 20,000.00 - Canara Bank','expense',1500],
 ['JM-PNBSMS','A/c XX1234 debited INR 300.00 Dt 24-12-26 10:11:12 thru UPI:435812345674.Bal INR 9,700.00 Not u?Fwd this SMS to 9264092640 to block UPI.-PNB','expense',300],
 ['VM-UNIONB','A/c *1234 Debited for Rs:450.00 on 24-12-2026 10:11:12 by Mob Bk ref no 435812345675 Avl Bal Rs:5000.00.If not you, Call 1800222243 -Union Bank of India','expense',450],
 ['VM-IDFCFB','Your A/C XXXXXXX1234 has been debited by INR 999.00 on 24/12/2026 for UPI to airtel@paytm. New Bal: INR 4,001.00. If not done by you, call 18004194332-IDFC FIRST Bank','expense',999],
 ['VM-INDUSB','INR 75.00 debited from A/c 12XX1234 towards UPI/435812345676/RAPIDO on 24-DEC-26. Avl Bal INR 925.00 - IndusInd Bank','expense',75],
 ['VM-YESBNK','INR 2,000.00 has been debited from your YES BANK A/c XX1234 on 24-12-2026 towards UPI Ref No 435812345677 to swiggy@icici','expense',2000],
 ['VM-ICICIB','ICICI Bank Acct XX234 debited for Rs 349.00 on 24-Dec-26; NETFLIX credited. UPI:435812345678. Call 18002662 for dispute. SMS BLOCK 234 to 9215676766.','expense',349],
 ['VM-ICICIB','INR 2,499.00 spent using ICICI Bank Card XX9876 on 24-Dec-26 on FLIPKART. Avl Limit: INR 47,501.00. If not you, call 1800 2662/SMS BLOCK 9876 to 9215676766','expense',2499],
 ['VM-HDFCBK','Rs.25000.00 credited to HDFC Bank A/c XX4821 on 24-12-26 by A/c linked to mobile 9XXXXXX123-SALARY (IMPS Ref No. 435812345679) Avl bal:Rs.37000','income',25000],
 ['VM-HDFCBK','Spent Rs.1,299 On HDFC Bank Card 5678 At AMAZON On 2026-12-24:10:11:12.Not You? To Block+Reissue Call 18002586161/SMS BLOCK CC 5678 to 7308080808','expense',1299],
 ['VM-FEDBNK','Rs 600.00 debited from your A/c XX1234 to VPA ola@ybl on 24-12-2026 10:11:12. UPI ref no 435812345680. -Federal Bank','expense',600],
 ['VM-AUBANK','Your AU Bank A/c XX1234 is debited with INR 150.00 on 24-12-2026 via UPI to blinkit@ybl. Ref 435812345681. Bal INR 850.00','expense',150],
 ['VM-PAYTMB','Paid Rs.40 to Chai Point from Paytm Payments Bank a/c 91XX1234. UPI Ref: 435812345682. Bal: Rs.960','expense',40],
 ['VM-AIRBNK','Rs. 200 debited from Airtel Payments Bank a/c 98XXXX1234 to dominos@axl. Ref 435812345683','expense',200],
 ['VM-ATMSBI','Rs.2000 withdrawn at SBI ATM S1BW000123 from A/cX1234 on 24Dec26 Transaction Number 1234. Available Balance Rs.8000.If not withdrawn by you, forward this SMS to 9223008333 -SBI','expense',2000],
 ['VM-SBICRD','Rs.799.00 spent on your SBI Credit Card ending 4321 at MYNTRA on 24/12/26. Trxn. not done by you? Report at https://sbicard.com/Dispute','expense',799],
 ['VM-HDFCBK','Rs 1,23,456.00 debited from A/c **4821 on 24-12-26 to VPA landlord@okhdfcbank (UPI Ref No 435812345684). Not you? Call 18002586161','expense',123456],
 ['VM-KOTAKB','Received Rs.700.00 in your Kotak Bank AC X1234 from friend@okicici on 24-12-26.UPI Ref:435812345685.','income',700],
 ['VM-ICICIB','Dear Customer, Acct XX234 is credited with Rs 1,000.00 on 24-Dec-26 from RAHUL. UPI:435812345686-ICICI Bank.','income',1000],
 ['VM-SBIUPI','Dear SBI UPI User, ur A/cX1234 credited by Rs500 on 24Dec26 by  (Ref no 435812345687)','income',500],
 ['VM-HDFCBK','Rs.150 debited from a/c **4821 on 24-12-26 to FASTAG. Avl bal Rs 8000','expense',150],
 ['VM-BOIIND','BOI -  Rs.350.00 Debited(UPI) from your A/c XX1234 on 24-12-2026. Avl Bal 3,650.00','expense',350],
 ['VM-IOBCHN','Your a/c no. XXXXXXXX1234 is debited for Rs.220.00 on 24-12-2026 and credited to a/c no. XXXXXXXX5678 (UPI Ref no 435812345688) -IOB','expense',220],
 ['VM-CENTBK','Rs. 180.00 debited from A/c XX1234 on 24-12-2026 thru UPI, Ref no 435812345689 to cab@ybl. Bal Rs 1820.00. -Central Bank of India','expense',180],
 ['VM-INDBNK','Your A/c 1234 is debited for Rs.90 on 24-12-26 by UPI 435812345690 to metro@paytm. Indian Bank','expense',90],
];
let fail=0;
for (const [s,b,type,amt,m] of cases){
  const r:any=parseSms({sender:s,body:b,timestamp:T});
  const ok=r.ok&&r.sms.type===type&&r.sms.amount===amt&&(!m||r.sms.merchant.toUpperCase().includes(m))&&!!r.sms.accountTail&&!/block|call|linked|vpa |\d{6,}/i.test(r.sms.merchant);
  if(!ok){fail++;console.log('FAIL',s,'|',b.slice(0,60).replace(/\n/g,' '),'=>',r.ok?{t:r.sms.type,a:r.sms.amount,m:r.sms.merchant,tail:r.sms.accountTail}:r.reason)}
}
console.log(`\nbanks: ${cases.length-fail} passed, ${fail} failed`);
if (fail) process.exit(1);
