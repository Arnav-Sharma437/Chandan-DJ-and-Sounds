<?php

namespace Database\Seeders;

use App\Models\AppSetting;
use App\Models\RulePolicy;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $adminEmail = env('ADMIN_EMAIL', 'admin@chandandjsounds.com');
        $adminPassword = env('ADMIN_PASSWORD', 'ChangeMeAdmin@2026');
        $adminName = env('ADMIN_NAME', 'Chandan Sharma');

        $admin = User::firstOrCreate(
            ['email' => $adminEmail],
            [
                'name' => $adminName,
                'app_role' => 'admin',
                'password' => Hash::make($adminPassword),
            ]
        );

        AppSetting::firstOrCreate(
            ['singleton_key' => true],
            [
                'business_name' => 'Chandan DJ & Sounds',
                'business_phone' => '+91 88940 57705',
                'petrol_allowance_per_day' => 40.00,
                'uniform_fine_amount' => 100.00,
                'monthly_paid_leave_limit' => 3,
                'salary_window_start_day' => 1,
                'salary_window_end_day' => 5,
                'is_peak_season' => true,
                'current_rules_version' => 1,
                'updated_by' => $admin->id,
            ]
        );

        $rules = [
            [
                'rule_key' => 'daily_attendance',
                'category' => 'Attendance',
                'title_en' => 'Daily Attendance Mandatory',
                'title_hi' => 'दैनिक उपस्थिति अनिवार्य',
                'content_en' => 'Daily attendance is mandatory for all staff members.',
                'content_hi' => 'सभी कर्मचारियों के लिए दैनिक उपस्थिति दर्ज करना अनिवार्य है।',
            ],
            [
                'rule_key' => 'separate_day_night',
                'category' => 'Attendance',
                'title_en' => 'Day & Night Duty Records',
                'title_hi' => 'दिन और रात की ड्यूटी',
                'content_en' => 'Day and Night duty must be recorded accurately. Night extension can be added when work continues into night.',
                'content_hi' => 'दिन और रात की ड्यूटी सही से दर्ज की जाएगी। यदि काम रात तक चले तो नाइट ड्यूटी जोड़ी जा सकती है।',
            ],
            [
                'rule_key' => 'leave_policy',
                'category' => 'Leave',
                'title_en' => 'Leave Policy (3 Paid Leaves / Month)',
                'title_hi' => 'छुट्टी नियम (3 सवेतन छुट्टियाँ प्रति माह)',
                'content_en' => 'Maximum 3 paid leaves per month with no carry-forward. Inform owner by phone for emergency leave. Peak season event-day leaves without notice may incur 2 days deduction.',
                'content_hi' => 'प्रति माह अधिकतम 3 सवेतन छुट्टियाँ मिलेंगी जो अगले माह नहीं जुड़ेंगी। आपातकाल में मालिक को फोन से सूचित करना अनिवार्य है।',
            ],
            [
                'rule_key' => 'salary_advance_records',
                'category' => 'Payments',
                'title_en' => 'Salary & Advance Records',
                'title_hi' => 'वेतन और एडवांस रिकॉर्ड',
                'content_en' => 'All salary, advance, recovery, and payment records are maintained transparently in the application. Salary window is 1st to 5th of each month.',
                'content_hi' => 'सभी वेतन, एडवांस और भुगतान रिकॉर्ड ऐप में दर्ज रहेंगे। वेतन भुगतान 1 से 5 तारीख के बीच होगा।',
            ],
            [
                'rule_key' => 'daily_wages_rates',
                'category' => 'Payments',
                'title_en' => 'Daily Wage Rates',
                'title_hi' => 'दैनिक मजदूरी दरें',
                'content_en' => 'Daily wages: ₹500 Day Duty and ₹1,000 Night Duty (or Admin-configured Operational / Non-Operational rates).',
                'content_hi' => 'दैनिक मजदूरी: ₹500 दिन की ड्यूटी और ₹1,000 रात की ड्यूटी (या एडमिन द्वारा निर्धारित दर)।',
            ],
            [
                'rule_key' => 'petrol_allowance',
                'category' => 'Payments',
                'title_en' => 'Fixed ₹40 Petrol Allowance',
                'title_hi' => 'निश्चित ₹40 पेट्रोल भत्ता',
                'content_en' => 'Petrol allowance is fixed at ₹40 per qualifying working day only when the employee brings their own bike. No distance or 9 KM condition applies.',
                'content_hi' => 'अपनी बाइक लाने पर प्रति कार्य दिवस ₹40 निश्चित पेट्रोल भत्ता मिलेगा। कोई दूरी की शर्त नहीं है।',
            ],
            [
                'rule_key' => 'summer_uniform',
                'category' => 'Uniform & Conduct',
                'title_en' => 'Summer Uniform',
                'title_hi' => 'गर्मियों की वर्दी',
                'content_en' => 'Summer uniform: Company T-shirt, jeans, and shoes are mandatory on duty.',
                'content_hi' => 'गर्मियों की वर्दी: ड्यूटी पर टी-शर्ट, जींस और जूते पहनना अनिवार्य है।',
            ],
            [
                'rule_key' => 'winter_uniform',
                'category' => 'Uniform & Conduct',
                'title_en' => 'Winter Uniform',
                'title_hi' => 'सर्दियों की वर्दी',
                'content_en' => 'Winter uniform: Company hoodie, jeans, and shoes are mandatory on duty.',
                'content_hi' => 'सर्दियों की वर्दी: ड्यूटी पर हुडी, जींस और जूते पहनना अनिवार्य है।',
            ],
            [
                'rule_key' => 'uniform_fine',
                'category' => 'Uniform & Conduct',
                'title_en' => '₹100 Uniform Fine',
                'title_hi' => '₹100 वर्दी जुर्माना',
                'content_en' => 'Not wearing the required uniform results in a fixed ₹100 fine.',
                'content_hi' => 'निर्धारित वर्दी न पहनने पर ₹100 का जुर्माना लगाया जाएगा।',
            ],
            [
                'rule_key' => 'off_season_store',
                'category' => 'Equipment Care',
                'title_en' => 'Off-Season Store & Maintenance Duty',
                'title_hi' => 'ऑफ-सीजन स्टोर और रखरखाव कार्य',
                'content_en' => 'During off-season, employees must report to the store for cleaning, repair, and maintenance tasks when assigned.',
                'content_hi' => 'ऑफ-सीजन के दौरान कर्मचारियों को स्टोर पर सफाई, मरम्मत और रखरखाव कार्य के लिए रिपोर्ट करना होगा।',
            ],
            [
                'rule_key' => 'digital_agreement',
                'category' => 'General',
                'title_en' => 'Mandatory Digital Agreement',
                'title_hi' => 'डिजिटल सहमति अनिवार्य',
                'content_en' => 'Reading the latest rules and providing a digital signature is mandatory before accessing the employee portal.',
                'content_hi' => 'कर्मचारी पोर्टल उपयोग करने से पहले नियमों को पढ़कर डिजिटल हस्ताक्षर करना अनिवार्य है।',
            ],
        ];

        foreach ($rules as $rule) {
            RulePolicy::firstOrCreate(
                ['rule_key' => $rule['rule_key'], 'version' => 1],
                [
                    ...$rule,
                    'is_active' => true,
                    'published_by' => $admin->id,
                ]
            );
        }
    }
}
