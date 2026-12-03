#include <iostream>
#include <cstdlib>
#include <ctime>
using namespace std;
int main() {
    srand(time(0));
    int target = rand() % 1000 + 1;
    cout << "猜一個 1 到 1000 的數字，你有 10 次機會" << endl;
    int guess = 0;
    for (int i = 1; i <= 10; i++) {
        cin >> guess;
        if (guess == target) {
            cout << "中了！你猜了 " << i << " 次" << endl;
            break;
        }
        else if (guess > target) cout << "太大了" << endl;
        else cout << "太小了" << endl;
    }
    if (guess != target) cout << "沒機會了，答案是 " << target << endl;
    return 0;
}
